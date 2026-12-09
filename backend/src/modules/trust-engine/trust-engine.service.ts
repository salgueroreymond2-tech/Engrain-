import { enqueueDomainAgents } from "../agents/contextual.queue";
import { createHash, randomUUID } from "node:crypto";
import type { Prisma, UserRole, VehicleTrustSignalType } from "../../generated/prisma/client";

import { prisma, servicePrisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { hashRecord } from "../../shared/security/integrity";
import { writeAudit } from "../../shared/services/audit.service";
import { mayServiceVehicle } from "../vehicles/vehicle-access.policy";
import { vehicleService } from "../vehicles/vehicle.service";
import { createPrivateEvidenceSignedUrl, uploadPrivateEvidence } from "../external-data/supabase-storage";
import { assessMileage, emptyHistoryState, evidenceFingerprint, finalizedMaintenanceHashesMatch, isDocumentationGap, signalFingerprint, trustStateFor } from "./trust-engine.policies";
import { VehicleHistoryAuditService } from "./vehicle-history-audit.service";

type Actor = { id: string; role: UserRole };

export const authorizeVehicleRead = async (vehicleId: string, actor: Actor) => {
  try {
    return await vehicleService.accessFor(vehicleId, actor);
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 404) {
      const exists = await prisma.vehicle.findUnique({ where: { id: vehicleId }, select: { id: true } });
      if (exists) {
        await FraudSignalService.record({ vehicleId, type: "UNAUTHORIZED_ACCESS", entityType: "Vehicle", entityId: vehicleId, suffix: actor.id, details: { outcome: "DENIED" } });
        await writeAudit({ actorUserId: actor.id, vehicleId, action: "UPDATE", entityType: "Vehicle", entityId: vehicleId, metadata: { accessAttempt: "DENIED" } });
      }
    }
    throw error;
  }
};

const recordSnapshotHash = (snapshot: Record<string, string | number | boolean | null>): string => hashRecord(snapshot);

export const FraudSignalService = {
  async record(input: { vehicleId: string; type: VehicleTrustSignalType; entityType?: string; entityId?: string; suffix?: string; details?: Prisma.InputJsonValue }) {
    const fingerprint = signalFingerprint(input.type, input.entityType, input.entityId, input.suffix);
    return prisma.vehicleTrustSignal.upsert({
      where: { vehicleId_fingerprint: { vehicleId: input.vehicleId, fingerprint } },
      create: { vehicleId: input.vehicleId, type: input.type, fingerprint, sourceEntityType: input.entityType, sourceEntityId: input.entityId, details: input.details, firstSeenAt: new Date(), lastSeenAt: new Date() },
      update: { lastSeenAt: new Date(), occurrenceCount: { increment: 1 } }
    });
  },

  async detect(vehicleId: string) {
    const [mileage, maintenance, evidence, externalRecords, events, latestAudit] = await Promise.all([
      prisma.vehicleMileageLog.findMany({ where: { vehicleId }, orderBy: [{ recordedAt: "asc" }, { createdAt: "asc" }] }),
      servicePrisma.maintenanceRecord.findMany({ where: { vehicleId }, orderBy: [{ performedAt: "asc" }, { createdAt: "asc" }], include: { evidences: { select: { id: true, sha256: true } }, parts: { select: { name: true, partNumber: true, quantity: true, unitCostCents: true } }, procedures: { select: { name: true, description: true, completedAt: true } } } }),
      prisma.serviceEvidence.findMany({ where: { vehicleId }, select: { id: true, sha256: true, createdAt: true } }),
      prisma.vehicleExternalRecord.findMany({ where: { vehicleId }, orderBy: { retrievedAt: "asc" } }),
      prisma.vehicleEvent.findMany({ where: { vehicleId }, orderBy: [{ occurredAt: "asc" }, { createdAt: "asc" }], select: { id: true, occurredAt: true, source: true } }),
      prisma.vehicleHistoryAudit.findFirst({ where: { vehicleId }, orderBy: { sequence: "desc" }, select: { createdAt: true } })
    ]);
    const candidates: Array<Parameters<typeof FraudSignalService.record>[0]> = [];

    for (const [index, reading] of mileage.entries()) {
      const neighbors = mileage.slice(0, index).map((item) => ({ id: item.id, mileageKm: item.mileageKm, recordedAt: item.recordedAt }));
      const result = assessMileage(neighbors, { id: reading.id, mileageKm: reading.mileageKm, recordedAt: reading.recordedAt });
      if (result.detected) candidates.push({ vehicleId, type: "MILEAGE_INCONSISTENCY", entityType: "VehicleMileageLog", entityId: reading.id, details: { reasons: result.reasons } });
    }

    const seenRecords = new Map<string, string>();
    for (const record of maintenance) {
      if (record.integrityStatus === "FINALIZED" && !finalizedMaintenanceHashesMatch({ ...record, evidenceHashes: record.evidences.map((item) => item.sha256), parts: record.parts, procedures: record.procedures })) {
        candidates.push({ vehicleId, type: "TAMPERED_HISTORY", entityType: "MaintenanceRecord", entityId: record.id, details: { version: record.version, note: "The finalized record digest does not match its currently stored content." } });
      }
      const key = [record.title.trim().toLocaleLowerCase(), record.performedAt?.toISOString().slice(0, 10) ?? "unknown-date", record.mileageKm ?? "unknown-mileage", record.organizationId ?? "none"].join("|");
      const duplicate = seenRecords.get(key);
      if (duplicate) candidates.push({ vehicleId, type: "DUPLICATE_RECORD", entityType: "MaintenanceRecord", entityId: record.id, suffix: duplicate, details: { review: "Similar vehicle records share normalized date, title, mileage, and organization." } });
      else seenRecords.set(key, record.id);
      if (record.recordSource === "WORKSHOP_RECORDED" && record.organizationId && await WorkshopIdentityService.status(record.organizationId) !== "VERIFIED") {
        candidates.push({ vehicleId, type: "UNVERIFIED_WORKSHOP", entityType: "MaintenanceRecord", entityId: record.id, details: { organizationId: record.organizationId, note: "Workshop identity has not been independently reviewed or its review is no longer valid." } });
      }
    }

    const hashCounts = new Map<string, string[]>();
    for (const item of evidence) hashCounts.set(item.sha256, [...(hashCounts.get(item.sha256) ?? []), item.id]);
    for (const [sha256, ids] of hashCounts) if (ids.length > 1) {
      for (const id of ids) candidates.push({ vehicleId, type: "REUSED_EVIDENCE", entityType: "ServiceEvidence", entityId: id, suffix: evidenceFingerprint(sha256), details: { occurrenceCount: ids.length, note: "Identical bytes were attached more than once; this does not establish authenticity." } });
    }

    for (const item of externalRecords) {
      if ((item.validUntil && item.validUntil < new Date()) || isDocumentationGap(item.retrievedAt, new Date(), 180) || item.status === "FAILED" || item.status === "MANUAL_REQUIRED") candidates.push({ vehicleId, type: "STALE_SOURCE", entityType: "VehicleExternalRecord", entityId: item.id, details: { validUntil: item.validUntil?.toISOString() ?? null, retrievedAt: item.retrievedAt.toISOString(), provider: item.providerId, status: item.status } });
    }
    for (const [index, left] of externalRecords.entries()) for (const right of externalRecords.slice(index + 1)) {
      if (left.providerId === right.providerId && left.recordType === right.recordType && JSON.stringify(left.data) !== JSON.stringify(right.data)) {
        candidates.push({ vehicleId, type: "SOURCE_CONFLICT", entityType: "VehicleExternalRecord", entityId: right.id, suffix: left.id, details: { recordType: right.recordType, providerId: right.providerId, conflictingRecords: [left.id, right.id] } });
      }
    }
    const actualEvents = events.filter((item) => item.source !== "SIMULATED").map((item) => item.occurredAt);
    const previous = actualEvents.at(-1) ?? null;
    if (previous && isDocumentationGap(previous, new Date())) candidates.push({ vehicleId, type: "DOCUMENTATION_GAP", entityType: "VehicleEvent", entityId: events.at(-1)?.id, details: { after: previous.toISOString(), thresholdDays: 180 } });
    if (latestAudit) {
      const chain = await VehicleHistoryAuditService.verify(vehicleId);
      if (!chain.valid) candidates.push({ vehicleId, type: "TAMPERED_HISTORY", entityType: "VehicleHistoryAudit", entityId: String(chain.invalidSequence ?? "unknown"), details: { invalidSequence: chain.invalidSequence, entriesChecked: chain.entriesChecked } });
    }
    return Promise.all(candidates.map((candidate) => FraudSignalService.record(candidate)));
  }
};

export const MileageConsistencyService = {
  async compare(vehicleId: string, candidate: { mileageKm: number; recordedAt: Date }) {
    const readings = await prisma.vehicleMileageLog.findMany({ where: { vehicleId }, select: { id: true, mileageKm: true, recordedAt: true } });
    return assessMileage(readings, candidate);
  }
};

const minimizeExternalData = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.slice(0, 100).map(minimizeExternalData);
  if (!value || typeof value !== "object") return value;
  const privateKey = /owner|person|name|email|phone|address|identity|national|passport|token|session|credential/i;
  return Object.fromEntries(Object.entries(value).filter(([key]) => !privateKey.test(key)).map(([key, child]) => [key, minimizeExternalData(child)]));
};

export const VehicleTrustService = {
  async get(vehicleId: string, actor: Actor) {
    await authorizeVehicleRead(vehicleId, actor);
    await FraudSignalService.detect(vehicleId);
    const [vehicle, maintenance, mileage, scans, events, disputes, signals, externalRecords, chain] = await Promise.all([
      prisma.vehicle.findUnique({ where: { id: vehicleId }, select: { id: true, make: true, model: true, year: true, isSimulated: true, createdAt: true } }),
      servicePrisma.maintenanceRecord.findMany({ where: { vehicleId }, include: { evidences: { include: { verifications: { orderBy: { createdAt: "desc" }, take: 1, select: { type: true, result: true } } } }, organization: { select: { id: true, type: true } }, parts: { select: { name: true, partNumber: true, quantity: true, unitCostCents: true } }, procedures: { select: { name: true, description: true, completedAt: true } } }, orderBy: { performedAt: "asc" } }),
      prisma.vehicleMileageLog.findMany({ where: { vehicleId }, orderBy: [{ recordedAt: "asc" }, { createdAt: "asc" }] }),
      prisma.diagnosticScan.findMany({ where: { vehicleId }, include: { troubleCodes: { select: { code: true, status: true, severity: true } }, evidences: { select: { id: true, sha256: true, createdAt: true } } }, orderBy: { scannedAt: "asc" } }),
      prisma.vehicleEvent.findMany({ where: { vehicleId }, include: { evidences: { select: { id: true, type: true, sha256: true, createdAt: true } } }, orderBy: [{ occurredAt: "asc" }, { createdAt: "asc" }] }),
      prisma.vehicleDispute.findMany({ where: { vehicleId }, select: { id: true, reason: true, status: true, targetEntityType: true, targetEntityId: true, description: true, createdAt: true, reviewedAt: true } }),
      prisma.vehicleTrustSignal.findMany({ where: { vehicleId, status: "OPEN" }, orderBy: { firstSeenAt: "desc" } }),
      prisma.vehicleExternalRecord.findMany({ where: { vehicleId }, include: { provider: { select: { code: true, name: true } } }, orderBy: { retrievedAt: "asc" } }),
      VehicleHistoryAuditService.verify(vehicleId)
    ]);
    if (!vehicle) throw new AppError(404, "VEHICLE_NOT_FOUND", "The requested vehicle does not exist.");
    const { entries: auditEntries, ...auditChain } = chain;
    const disputedTargets = new Set(disputes.filter((item) => item.status === "OPEN" || item.status === "UNDER_REVIEW").map((item) => `${item.targetEntityType}:${item.targetEntityId}`));
    const timeline = [
      ...maintenance.map((item) => ({ id: item.id, type: "MAINTENANCE" as const, occurredAt: item.performedAt ?? item.createdAt, recordedAt: item.createdAt, authorId: item.createdByUserId, organizationId: item.organizationId, source: item.recordSource, trustState: trustStateFor({ source: item.recordSource, simulated: vehicle.isSimulated || item.isSimulated, disputed: disputedTargets.has(`MaintenanceRecord:${item.id}`), evidenceCount: item.evidences.length, independentlyReviewed: item.evidences.some((e) => e.verifications.some((v) => v.type === "HUMAN_REVIEW" && v.result === "SUPPORTED")) }), evidence: item.evidences.map(({ id, type, sha256, createdAt, verifications }) => ({ id, type, sha256, createdAt, latestReview: verifications[0] ?? null })), record: { title: item.title, description: item.description, mileageKm: item.mileageKm, status: item.status, integrityStatus: item.integrityStatus, integrityHashValid: item.integrityStatus !== "FINALIZED" || finalizedMaintenanceHashesMatch({ ...item, evidenceHashes: item.evidences.map((evidence) => evidence.sha256), parts: item.parts, procedures: item.procedures }), contentHash: item.contentHash, contentHashVersion: item.contentHashVersion, finalizedHash: item.finalizedHash, version: item.version, parts: item.parts, procedures: item.procedures, isSimulated: item.isSimulated || vehicle.isSimulated, workshop: item.organization?.type === "WORKSHOP" ? item.organization.id : null } })),
      ...mileage.map((item) => ({ id: item.id, type: "MILEAGE" as const, occurredAt: item.recordedAt, recordedAt: item.createdAt, authorId: item.recordedByUserId, organizationId: item.organizationId, source: item.recordSource, trustState: trustStateFor({ source: item.recordSource, simulated: vehicle.isSimulated, disputed: disputedTargets.has(`VehicleMileageLog:${item.id}`), evidenceCount: 0 }), evidence: [], record: { mileageKm: item.mileageKm, inconsistencyDetected: item.inconsistencyDetected, inconsistencyReason: item.inconsistencyReason } })),
      ...scans.map((item) => ({ id: item.id, type: "DIAGNOSTIC" as const, occurredAt: item.scannedAt, recordedAt: item.createdAt, authorId: item.performedByUserId, organizationId: item.organizationId, source: item.recordSource, trustState: trustStateFor({ source: item.recordSource, simulated: item.isSimulated, disputed: disputedTargets.has(`DiagnosticScan:${item.id}`), evidenceCount: item.evidences.length }), evidence: item.evidences, record: { status: item.status, mileageKm: item.mileageKm, troubleCodes: item.troubleCodes } })),
      ...events.map((item) => ({ id: item.id, type: "EVENT" as const, occurredAt: item.occurredAt, recordedAt: item.createdAt, authorId: item.authorUserId, organizationId: item.organizationId, source: item.source, trustState: trustStateFor({ source: item.source, simulated: item.source === "SIMULATED" || vehicle.isSimulated, disputed: disputedTargets.has(`VehicleEvent:${item.id}`), evidenceCount: item.evidences.length }), evidence: item.evidences, record: { eventType: item.type, summary: item.summary, identityStatus: item.identityStatus, integrityStatus: item.integrityStatus, contentHash: item.contentHash, finalizedHash: item.finalizedHash, version: item.version } })),
      ...auditEntries.map((item) => ({ id: item.id, type: "AUDIT_CHANGE" as const, occurredAt: item.createdAt, recordedAt: item.createdAt, authorId: item.actorUserId, organizationId: item.organizationId, source: "OWNER_DECLARED" as const, trustState: "OWNER_DECLARED" as const, evidence: [], record: { sequence: item.sequence, action: item.action, entityType: item.entityType, entityId: item.entityId, snapshotHash: item.snapshotHash, previousHash: item.previousHash, entryHash: item.entryHash } }))
    ].sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime() || a.recordedAt.getTime() - b.recordedAt.getTime());
    const hasTechnicalHistory = maintenance.length > 0 || mileage.length > 0 || scans.length > 0 || events.some((event) => ["MILEAGE_RECORDED", "MILEAGE_INCONSISTENCY_DETECTED", "MAINTENANCE_RECORDED", "MAINTENANCE_FINALIZED", "MAINTENANCE_CORRECTED", "DIAGNOSTIC_RECORDED"].includes(event.type));
    const historyStatus = emptyHistoryState(hasTechnicalHistory ? 1 : 0);
    return {
      vehicle,
      status: historyStatus,
      timeline,
      externalSources: externalRecords.map((record) => ({ id: record.id, provider: record.provider.code, providerName: record.provider.name, status: record.status, retrievedAt: record.retrievedAt, validUntil: record.validUntil, isSimulated: record.isSimulated, data: minimizeExternalData(record.data), warning: record.status === "FAILED" || record.status === "MANUAL_REQUIRED" ? "Source unavailable; unavailable information must not be interpreted as a negative finding." : undefined })),
      disputes,
      signals,
      auditChain,
      auditHistory: auditEntries,
      limitations: [
        ...(historyStatus === "NOT_AVAILABLE" ? ["No Engrain technical history is available. This does not mean the vehicle has a clean history."] : []),
        "The record represents the supplied source and stored evidence; it does not prove a repair or procedure occurred correctly.",
        "A matching SHA-256 hash shows bytes match a previously recorded version, not that the file or its contents are authentic.",
        "A human evidence review assesses document consistency only; it does not certify vehicle condition or confirm work was performed.",
        "External source availability and freshness vary; unavailable data is not evidence of absence.",
        "This trust report is not a numeric mechanical-health rating."
      ]
    };
  }
};

const evidenceMagicMatches = (mimeType: string, bytes: Buffer): boolean => {
  if (mimeType === "application/pdf") return bytes.subarray(0, 5).toString("ascii") === "%PDF-";
  if (mimeType === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9;
  if (mimeType === "image/png") return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mimeType === "image/webp") return bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP";
  return false;
};

export const EvidenceVerificationService = {
  async upload(vehicleId: string, actor: Actor, input: { bytes: Buffer; fileName: string; mimeType: string; type: "IMAGE" | "PDF" | "INVOICE" | "OBD_REPORT"; workOrderId?: string; workOrderItemId?: string; category?: string; description?: string }, requestId?: string) {
    const access = await authorizeVehicleRead(vehicleId, actor);
    if (!mayServiceVehicle(access)) throw new AppError(403, "FORBIDDEN", "Service or manage access is required to attach vehicle evidence.");
    if (input.workOrderId) {
      if (actor.role !== "MECHANIC" && actor.role !== "WORKSHOP_ADMIN" && actor.role !== "SUPER_ADMIN") throw new AppError(403, "FORBIDDEN", "Only the assigned workshop organization may attach work order evidence.");
      const order = await servicePrisma.workOrder.findFirst({ where: { id: input.workOrderId, vehicleId }, select: { id: true, organizationId: true, status: true } });
      if (!order) throw new AppError(404, "WORK_ORDER_NOT_FOUND", "The requested work order does not exist for this vehicle.");
      if (input.workOrderItemId) {
        const item = await servicePrisma.workOrderLineItem.findFirst({ where: { id: input.workOrderItemId, workOrderId: order.id }, select: { id: true } });
        if (!item) throw new AppError(404, "WORK_ORDER_ITEM_NOT_FOUND", "The selected activity does not belong to this work order.");
      }
      if (order.status === "COMPLETED" || order.status === "CANCELLED") throw new AppError(409, "WORK_ORDER_CLOSED", "Evidence cannot be added after a work order is closed.");
      if (actor.role !== "SUPER_ADMIN") {
        const membership = await servicePrisma.organizationMember.findFirst({ where: { organizationId: order.organizationId, userId: actor.id, status: "ACTIVE", role: { in: ["WORKSHOP_ADMIN", "MECHANIC"] }, organization: { is: { type: "WORKSHOP", isActive: true } } }, select: { id: true } });
        if (!membership) throw new AppError(404, "WORK_ORDER_NOT_FOUND", "The requested work order does not exist.");
      }
      const extension = input.mimeType === "application/pdf" ? /\.pdf$/i : input.mimeType === "image/jpeg" ? /\.(jpe?g)$/i : input.mimeType === "image/png" ? /\.png$/i : /\.webp$/i;
      if (!extension.test(input.fileName)) throw new AppError(422, "EVIDENCE_EXTENSION_MISMATCH", "The file extension must match the declared PDF or image type.");
    }
    if (input.bytes.length === 0 || input.bytes.length > 10_000_000) throw new AppError(input.bytes.length > 10_000_000 ? 413 : 422, "INVALID_EVIDENCE_SIZE", "Evidence must be between 1 byte and 10 MB.");
    if (!evidenceMagicMatches(input.mimeType, input.bytes)) throw new AppError(422, "EVIDENCE_CONTENT_TYPE_MISMATCH", "The evidence bytes do not match the declared PDF or image type.");
    const sha256 = createHash("sha256").update(input.bytes).digest("hex");
    const previousCount = await prisma.serviceEvidence.count({ where: { sha256 } });
    const extension = input.mimeType === "application/pdf" ? "pdf" : input.mimeType === "image/jpeg" ? "jpg" : input.mimeType === "image/png" ? "png" : "webp";
    const storageKey = input.workOrderId ? `work-orders/${input.workOrderId}/${randomUUID()}.${extension}` : `vehicles/${vehicleId}/${randomUUID()}.${extension}`;
    await uploadPrivateEvidence(storageKey, input.bytes, input.mimeType);
    try {
      const created = await prisma.$transaction(async (transaction) => {
        const evidence = await transaction.serviceEvidence.create({ data: { vehicleId, workOrderId: input.workOrderId, workOrderLineItemId: input.workOrderItemId, category: input.category ?? "OTHER", description: input.description, uploadedByUserId: actor.id, type: input.type, storageKey, fileName: input.fileName, mimeType: input.mimeType, sizeBytes: input.bytes.length, sha256 } });
        await transaction.evidenceVerification.create({ data: { evidenceId: evidence.id, vehicleId, type: "SERVER_HASH", result: "MATCH", observedSha256: sha256, note: "SHA-256 computed by server from the uploaded bytes. This does not attest file authenticity." } });
        await VehicleHistoryAuditService.append(transaction, { vehicleId, actorUserId: actor.id, action: "EVIDENCE_UPLOADED", entityType: "ServiceEvidence", entityId: evidence.id, snapshotHash: recordSnapshotHash({ evidenceId: evidence.id, sha256, sizeBytes: input.bytes.length, mimeType: input.mimeType }) });
        await writeAudit({ actorUserId: actor.id, organizationId: input.workOrderId ? (await transaction.workOrder.findUnique({ where: { id: input.workOrderId }, select: { organizationId: true } }))?.organizationId : undefined, vehicleId, action: "CREATE", entityType: "ServiceEvidence", entityId: evidence.id, requestId, metadata: { sha256, sizeBytes: input.bytes.length, workOrderId: input.workOrderId, workOrderItemId: input.workOrderItemId, category: input.category ?? "OTHER" } }, transaction);
        await enqueueDomainAgents(transaction, { type: "DOCUMENT_UPLOADED", actor, vehicleId, eventId: evidence.id });
        return evidence;
      });
      if (previousCount > 0) await FraudSignalService.record({ vehicleId, type: "REUSED_EVIDENCE", entityType: "ServiceEvidence", entityId: created.id, suffix: evidenceFingerprint(sha256), details: { sha256, note: "Identical bytes are already present. This signal requires review and does not allege fraud." } });
      return { id: created.id, vehicleId, type: created.type, fileName: created.fileName, mimeType: created.mimeType, sizeBytes: created.sizeBytes, sha256: created.sha256, createdAt: created.createdAt, verification: "SERVER_HASH_MATCH", note: "Hash confirms byte integrity against this stored version, not document authenticity." };
    } catch (error) {
      const { deletePrivateEvidence } = await import("../external-data/supabase-storage");
      await deletePrivateEvidence(storageKey).catch(() => undefined);
      throw error;
    }
  },

  async createLink(evidenceId: string, actor: Actor, requestId?: string) {
    const evidence = await prisma.serviceEvidence.findUnique({ where: { id: evidenceId }, select: { id: true, vehicleId: true, storageKey: true, workOrder: { select: { organizationId: true } } } });
    if (!evidence?.vehicleId) throw new AppError(404, "EVIDENCE_NOT_FOUND", "The requested evidence was not found.");
    await authorizeVehicleRead(evidence.vehicleId, actor);
    if (evidence.workOrder && actor.role !== "VEHICLE_OWNER" && actor.role !== "SUPER_ADMIN") {
      const membership = await prisma.organizationMember.findFirst({ where: { organizationId: evidence.workOrder.organizationId, userId: actor.id, status: "ACTIVE", role: { in: ["WORKSHOP_ADMIN", "MECHANIC"] } }, select: { id: true } });
      if (!membership) throw new AppError(404, "EVIDENCE_NOT_FOUND", "The requested evidence was not found.");
    }
    const link = await createPrivateEvidenceSignedUrl(evidence.storageKey);
    await writeAudit({ actorUserId: actor.id, vehicleId: evidence.vehicleId, action: "UPDATE", entityType: "ServiceEvidence", entityId: evidence.id, requestId, metadata: { access: "SIGNED_LINK_CREATED", expiresAt: link.expiresAt.toISOString() } });
    return link;
  },

  async review(evidenceId: string, actor: Actor, input: { result: "SUPPORTED" | "DISCREPANCY" | "INSUFFICIENT"; note: string }, requestId?: string) {
    if (actor.role !== "SUPER_ADMIN") throw new AppError(403, "FORBIDDEN", "Only a super administrator may record an independent evidence review.");
    const evidence = await prisma.serviceEvidence.findUnique({ where: { id: evidenceId }, select: { id: true, vehicleId: true, uploadedByUserId: true, sha256: true } });
    if (!evidence?.vehicleId) throw new AppError(404, "EVIDENCE_NOT_FOUND", "The requested evidence was not found.");
    const vehicleId = evidence.vehicleId;
    if (evidence.uploadedByUserId === actor.id) throw new AppError(409, "REVIEWER_MUST_BE_INDEPENDENT", "Evidence must be reviewed by someone other than its uploader.");
    return prisma.$transaction(async (transaction) => {
      const review = await transaction.evidenceVerification.create({ data: { evidenceId, vehicleId, type: "HUMAN_REVIEW", result: input.result, reviewerUserId: actor.id, note: input.note } });
      await VehicleHistoryAuditService.append(transaction, { vehicleId, actorUserId: actor.id, action: "EVIDENCE_REVIEWED", entityType: "EvidenceVerification", entityId: review.id, snapshotHash: recordSnapshotHash({ evidenceId, result: input.result, sha256: evidence.sha256 }) });
      await writeAudit({ actorUserId: actor.id, vehicleId, action: "UPDATE", entityType: "EvidenceVerification", entityId: review.id, requestId, metadata: { result: input.result } }, transaction);
      return review;
    });
  }
};

export const WorkshopIdentityService = {
  async request(organizationId: string, actor: Actor, input: { method: string; referenceHash?: string }, requestId?: string) {
    if (actor.role !== "WORKSHOP_ADMIN" && actor.role !== "SUPER_ADMIN") throw new AppError(403, "FORBIDDEN", "Workshop administrator access is required.");
    const organization = await prisma.organization.findFirst({ where: { id: organizationId, type: "WORKSHOP", isActive: true }, select: { id: true } });
    if (actor.role !== "SUPER_ADMIN" && !organization) throw new AppError(404, "ORGANIZATION_NOT_FOUND", "The workshop organization was not found.");
    const membership = actor.role === "SUPER_ADMIN" ? true : await prisma.organizationMember.findFirst({ where: { organizationId, userId: actor.id, status: "ACTIVE", role: "WORKSHOP_ADMIN" }, select: { id: true } });
    if (!membership) throw new AppError(404, "ORGANIZATION_NOT_FOUND", "The workshop organization was not found.");
    if (!organization) throw new AppError(422, "INVALID_WORKSHOP_ORGANIZATION", "The organization must be an active workshop.");
    const result = await prisma.workshopIdentityVerification.create({ data: { organizationId, requestedById: actor.id, method: input.method, referenceHash: input.referenceHash } });
    await writeAudit({ actorUserId: actor.id, organizationId, action: "CREATE", entityType: "WorkshopIdentityVerification", entityId: result.id, requestId, metadata: { status: result.status, method: result.method } });
    return result;
  },

  async review(id: string, actor: Actor, input: { status: "VERIFIED" | "REJECTED"; note: string; validUntil?: Date }, requestId?: string) {
    if (actor.role !== "SUPER_ADMIN") throw new AppError(403, "FORBIDDEN", "Only a super administrator may review workshop identity.");
    const request = await prisma.workshopIdentityVerification.findUnique({ where: { id } });
    if (!request) throw new AppError(404, "WORKSHOP_VERIFICATION_NOT_FOUND", "The workshop verification request was not found.");
    if (request.status !== "PENDING_REVIEW") throw new AppError(409, "WORKSHOP_VERIFICATION_ALREADY_REVIEWED", "The workshop verification request is already closed.");
    if (request.requestedById === actor.id) throw new AppError(409, "REVIEWER_MUST_BE_INDEPENDENT", "Workshop verification must be reviewed by a different administrator.");
    const reviewed = await prisma.workshopIdentityVerification.update({ where: { id }, data: { status: input.status, reviewedById: actor.id, reviewedAt: new Date(), note: input.note, validUntil: input.status === "VERIFIED" ? (input.validUntil ?? new Date(Date.now() + 365 * 24 * 60 * 60 * 1_000)) : null } });
    await writeAudit({ actorUserId: actor.id, organizationId: request.organizationId, action: "UPDATE", entityType: "WorkshopIdentityVerification", entityId: id, requestId, metadata: { status: reviewed.status, validUntil: reviewed.validUntil?.toISOString() } });
    return reviewed;
  },

  async status(organizationId: string) {
    const latest = await prisma.workshopIdentityVerification.findFirst({ where: { organizationId }, orderBy: { requestedAt: "desc" } });
    return latest?.status === "VERIFIED" && (!latest.validUntil || latest.validUntil > new Date()) ? "VERIFIED" : latest?.status ?? "PENDING_REVIEW";
  }
};

export const VehicleDisputeService = {
  async open(vehicleId: string, actor: Actor, input: { reason: string; description: string; targetEntityType?: string; targetEntityId?: string; evidenceIds?: string[] }, requestId?: string) {
    await authorizeVehicleRead(vehicleId, actor);
    const evidenceIds = [...new Set(input.evidenceIds ?? [])];
    if (evidenceIds.length !== (input.evidenceIds ?? []).length) throw new AppError(422, "DUPLICATE_EVIDENCE_ID", "The dispute evidence list contains duplicate IDs.");
    const evidence = evidenceIds.length ? await servicePrisma.serviceEvidence.findMany({ where: { id: { in: evidenceIds }, vehicleId }, select: { id: true, sha256: true } }) : [];
    if (evidence.length !== evidenceIds.length) throw new AppError(422, "DISPUTE_EVIDENCE_UNAUTHORIZED", "Dispute evidence must belong to the authorized vehicle.");
    if (input.targetEntityType && input.targetEntityId) {
      const target = input.targetEntityType === "MaintenanceRecord" ? await prisma.maintenanceRecord.findFirst({ where: { id: input.targetEntityId, vehicleId }, select: { id: true } })
        : input.targetEntityType === "VehicleEvent" ? await prisma.vehicleEvent.findFirst({ where: { id: input.targetEntityId, vehicleId }, select: { id: true } })
        : input.targetEntityType === "VehicleMileageLog" ? await prisma.vehicleMileageLog.findFirst({ where: { id: input.targetEntityId, vehicleId }, select: { id: true } })
        : input.targetEntityType === "DiagnosticScan" ? await prisma.diagnosticScan.findFirst({ where: { id: input.targetEntityId, vehicleId }, select: { id: true } })
        : input.targetEntityType === "ServiceEvidence" ? await prisma.serviceEvidence.findFirst({ where: { id: input.targetEntityId, vehicleId }, select: { id: true } })
        : null;
      if (!target) throw new AppError(422, "DISPUTE_TARGET_INVALID", "The disputed record type is not supported or does not belong to this vehicle.");
    }
    const dispute = await servicePrisma.$transaction(async (transaction) => {
      const created = await transaction.vehicleDispute.create({ data: {
        vehicleId, openedByUserId: actor.id, reason: input.reason, description: input.description,
        targetEntityType: input.targetEntityType, targetEntityId: input.targetEntityId,
        ...(evidenceIds.length ? { evidence: { create: evidenceIds.map((evidenceId) => ({ evidence: { connect: { id: evidenceId } } })) } } : {})
      } });
      await VehicleHistoryAuditService.append(transaction as unknown as import("../../generated/prisma/client").Prisma.TransactionClient, { vehicleId, actorUserId: actor.id, action: "DISPUTE_OPENED", entityType: "VehicleDispute", entityId: created.id, snapshotHash: hashRecord({ vehicleId, disputeId: created.id, reason: input.reason, descriptionHash: hashRecord(input.description), targetEntityType: input.targetEntityType, targetEntityId: input.targetEntityId, createdAt: created.createdAt }) });
      if (input.targetEntityType === "MaintenanceRecord" && input.targetEntityId) {
        const verification = await transaction.maintenanceServiceVerification.create({
          data: {
            maintenanceRecordId: input.targetEntityId,
            vehicleId,
            actorUserId: actor.id,
            vehicleDisputeId: created.id,
            kind: "DISPUTE",
            outcome: "DISCREPANCY",
            note: "A vehicle participant opened a dispute. The original maintenance declaration remains unchanged.",
            ...(evidenceIds.length ? { evidences: { create: evidenceIds.map((evidenceId) => ({ evidence: { connect: { id: evidenceId } } })) } } : {})
          }
        });
        await VehicleHistoryAuditService.append(transaction as unknown as import("../../generated/prisma/client").Prisma.TransactionClient, { vehicleId, actorUserId: actor.id, action: "SERVICE_DISPUTE_RECORDED", entityType: "MaintenanceServiceVerification", entityId: verification.id, snapshotHash: hashRecord({ disputeId: created.id, verificationId: verification.id, maintenanceRecordId: input.targetEntityId, evidenceHashes: evidence.map((item) => item.sha256).sort(), createdAt: verification.createdAt }) });
      }
      await writeAudit({ actorUserId: actor.id, vehicleId, action: "CREATE", entityType: "VehicleDispute", entityId: created.id, requestId, metadata: { reason: input.reason, targetEntityType: input.targetEntityType, evidenceCount: evidenceIds.length } }, transaction as unknown as import("../../generated/prisma/client").PrismaClient);
      return created;
    });
    if (input.targetEntityType && input.targetEntityId) await FraudSignalService.record({ vehicleId, type: "SOURCE_CONFLICT", entityType: input.targetEntityType, entityId: input.targetEntityId, suffix: dispute.id, details: { disputeId: dispute.id, status: dispute.status } });
    return dispute;
  },

  async list(vehicleId: string, actor: Actor) {
    await authorizeVehicleRead(vehicleId, actor);
    return prisma.vehicleDispute.findMany({ where: { vehicleId }, orderBy: { createdAt: "desc" }, select: { id: true, reason: true, description: true, status: true, targetEntityType: true, targetEntityId: true, createdAt: true, reviewedAt: true, reviewSummary: true } });
  },

  async review(id: string, actor: Actor, input: { status: "UNDER_REVIEW" | "RESOLVED" | "DISMISSED"; reviewSummary: string }, requestId?: string) {
    if (actor.role !== "SUPER_ADMIN") throw new AppError(403, "FORBIDDEN", "Only a super administrator may review vehicle disputes.");
    const existing = await prisma.vehicleDispute.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, "DISPUTE_NOT_FOUND", "The vehicle dispute was not found.");
    if (existing.openedByUserId === actor.id) throw new AppError(409, "REVIEWER_MUST_BE_INDEPENDENT", "A dispute must be reviewed by a different administrator.");
    return prisma.$transaction(async (transaction) => {
      const reviewedAt = new Date();
      const updated = await transaction.vehicleDispute.updateMany({ where: { id, status: { in: ["OPEN", "UNDER_REVIEW"] } }, data: { status: input.status, reviewSummary: input.reviewSummary, reviewedByUserId: actor.id, reviewedAt } });
      if (updated.count !== 1) throw new AppError(409, "DISPUTE_ALREADY_CLOSED", "This dispute was already closed by another reviewer.");
      const dispute = await transaction.vehicleDispute.findUniqueOrThrow({ where: { id } });
      await VehicleHistoryAuditService.append(transaction, { vehicleId: existing.vehicleId, actorUserId: actor.id, action: "DISPUTE_REVIEWED", entityType: "VehicleDispute", entityId: id, snapshotHash: hashRecord({ disputeId: id, status: dispute.status, reviewSummaryHash: hashRecord(input.reviewSummary), reviewedAt: dispute.reviewedAt }) });
      await writeAudit({ actorUserId: actor.id, vehicleId: existing.vehicleId, action: "UPDATE", entityType: "VehicleDispute", entityId: id, requestId, metadata: { status: input.status } }, transaction);
      return dispute;
    });
  }
};

export const protectedMutationSignal = async (vehicleId: string, actor: Actor, entityType: string, entityId: string, requestId?: string) => {
  await FraudSignalService.record({ vehicleId, type: "PROTECTED_MUTATION_ATTEMPT", entityType, entityId, suffix: actor.id, details: { outcome: "DENIED", actorId: actor.id } });
  await writeAudit({ actorUserId: actor.id, vehicleId, action: "DELETE", entityType, entityId, requestId, metadata: { outcome: "DENIED_PROTECTED_RECORD" } });
};

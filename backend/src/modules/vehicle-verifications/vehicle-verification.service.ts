import { createHash, randomBytes } from "node:crypto";
import { Prisma, type VehicleVerificationCertificate } from "../../generated/prisma/client";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import type { AuthenticatedUser } from "../../shared/types/auth";
import type { VehicleVerificationInput } from "./vehicle-verification.schemas";
import { canIssueVehicleVerification, publicVehicleVerificationView, signVehicleVerification, verifyVehicleVerificationSignature } from "./vehicle-verification.policy";

type Actor = Pick<AuthenticatedUser, "id" | "role">;
const jsonInput = (value: unknown): Prisma.InputJsonValue => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
const canonical = (value: unknown): string => Array.isArray(value) ? "[" + value.map(canonical).join(",") + "]" : value && typeof value === "object" ? "{" + Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => JSON.stringify(key) + ":" + canonical(item)).join(",") + "}" : JSON.stringify(value) ?? "null";
const hash = (value: unknown): string => createHash("sha256").update(canonical(value)).digest("hex");
const validationUrl = (token: string): string => new URL("/verify-certificate/" + token, new URL(env.PUBLIC_PASSPORT_URL).origin).toString();

const requireWorkshop = async (vehicleId: string, actor: Actor, write = false, requiredOrganizationId?: string) => {
  if (actor.role !== "WORKSHOP_ADMIN" && actor.role !== "MECHANIC") throw new AppError(403, "WORKSHOP_MEMBERSHIP_REQUIRED", "An active workshop member is required.");
  const members = await prisma.organizationMember.findMany({ where: { userId: actor.id, role: actor.role, status: "ACTIVE", ...(requiredOrganizationId ? { organizationId: requiredOrganizationId } : {}), organization: { type: "WORKSHOP", isActive: true, workshop: { isActive: true } } }, select: { organizationId: true, organization: { select: { workshop: { select: { id: true, name: true, address: true } } } } } });
  if (!members.length) throw new AppError(403, "ACTIVE_WORKSHOP_REQUIRED", "An active workshop membership is required.");
  const organizationIds = members.map((member) => member.organizationId);
  const workshopIds = members.flatMap((member) => member.organization.workshop ? [member.organization.workshop.id] : []);
  const grant = await prisma.vehicleAccessGrant.findFirst({ where: { vehicleId, status: "ACTIVE", OR: [{ workshopId: { in: workshopIds } }, { organizationId: { in: organizationIds } }], permission: write ? { in: ["SERVICE", "MANAGE"] } : { in: ["VIEW", "SERVICE", "MANAGE"] }, AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }] }, select: { workshopId: true, organizationId: true } });
  if (!grant) throw new AppError(404, "VEHICLE_NOT_FOUND", "The vehicle was not found or is not shared with this workshop.");
  const member = members.find((candidate) => candidate.organizationId === grant.organizationId || candidate.organization.workshop?.id === grant.workshopId);
  const workshop = member?.organization.workshop;
  if (!member || !workshop) throw new AppError(404, "VEHICLE_NOT_FOUND", "The vehicle was not found or is not shared with this workshop.");
  const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId }, select: { id: true, vin: true, plate: true, make: true, model: true, year: true, mileageKm: true, isSimulated: true } });
  if (!vehicle) throw new AppError(404, "VEHICLE_NOT_FOUND", "The vehicle was not found.");
  return { vehicle, workshop, organizationId: member.organizationId };
};

const requireCertificate = async (id: string, actor: Actor, admin = false, write = false) => {
  const certificate = await prisma.vehicleVerificationCertificate.findUnique({ where: { id } });
  if (!certificate) throw new AppError(404, "CERTIFICATE_NOT_FOUND", "The verification certificate was not found.");
  if ((actor.role !== "WORKSHOP_ADMIN" && actor.role !== "MECHANIC") || (admin && !canIssueVehicleVerification(actor.role))) throw new AppError(403, admin ? "WORKSHOP_ADMIN_REQUIRED" : "WORKSHOP_MEMBERSHIP_REQUIRED", admin ? "Only a workshop administrator can issue or revoke a certificate." : "An active workshop member is required.");
  const membership = await prisma.organizationMember.findFirst({ where: { organizationId: certificate.organizationId, userId: actor.id, role: actor.role, status: "ACTIVE" }, select: { id: true } });
  if (!membership) throw new AppError(404, "CERTIFICATE_NOT_FOUND", "The verification certificate was not found.");
  await requireWorkshop(certificate.vehicleId, actor, write, certificate.organizationId);
  return certificate;
};

const validateEvidence = async (vehicleId: string, items: VehicleVerificationInput["checklist"]) => {
  const ids = [...new Set(items.flatMap((item) => item.evidenceIds))];
  if (ids.length && (await prisma.serviceEvidence.count({ where: { id: { in: ids }, OR: [{ vehicleId }, { maintenanceRecord: { vehicleId } }, { workOrder: { vehicleId } }, { diagnosticScan: { vehicleId } }] } })) !== ids.length) throw new AppError(422, "EVIDENCE_NOT_AUTHORIZED", "Every evidence reference must belong to the authorized vehicle.");
};

const makeSnapshot = async (certificate: VehicleVerificationCertificate, workshop: { name: string; address: string | null }, reviewerName: string) => {
  const [vehicle, maintenance, orders, scans, evidenceIndex] = await Promise.all([
    prisma.vehicle.findUniqueOrThrow({ where: { id: certificate.vehicleId }, select: { id: true, vin: true, plate: true, make: true, model: true, year: true, mileageKm: true, isSimulated: true } }),
    prisma.maintenanceRecord.findMany({ where: { vehicleId: certificate.vehicleId }, orderBy: { performedAt: "desc" }, take: 100, include: { procedures: { select: { name: true } }, parts: { select: { name: true, quantity: true } }, evidences: { select: { id: true, type: true, fileName: true, mimeType: true, sizeBytes: true, sha256: true, createdAt: true } }, workshop: { select: { name: true } } } }),
    prisma.workOrder.findMany({ where: { vehicleId: certificate.vehicleId }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, reference: true, title: true, status: true, openedAt: true, closedAt: true, evidences: { select: { id: true, type: true, fileName: true, mimeType: true, sizeBytes: true, sha256: true, createdAt: true } } } }),
    prisma.diagnosticScan.findMany({ where: { vehicleId: certificate.vehicleId }, orderBy: { scannedAt: "desc" }, take: 50, include: { troubleCodes: { select: { code: true, status: true, severity: true, description: true } }, measurements: { select: { metric: true, label: true, rawValue: true, unit: true, capturedAt: true } } } }),
    prisma.serviceEvidence.findMany({ where: { OR: [{ vehicleId: certificate.vehicleId }, { maintenanceRecord: { vehicleId: certificate.vehicleId } }, { workOrder: { vehicleId: certificate.vehicleId } }, { diagnosticScan: { vehicleId: certificate.vehicleId } }] }, orderBy: { createdAt: "desc" }, take: 500, select: { id: true, type: true, fileName: true, mimeType: true, sizeBytes: true, sha256: true, createdAt: true, maintenanceRecordId: true, workOrderId: true, diagnosticScanId: true } })
  ]);
  const checklist = certificate.checklist as Array<Record<string, unknown>>;
  return {
    document: { id: certificate.id, seriesId: certificate.seriesId, version: certificate.version, reviewedAt: certificate.reviewedAt?.toISOString() ?? null, status: "ISSUED", workshopId: certificate.workshopId, reviewer: reviewerName },
    workshop: { name: workshop.name, address: workshop.address },
    vehicle: { id: vehicle.id, vin: vehicle.vin, plate: vehicle.plate, make: vehicle.make, model: vehicle.model, year: vehicle.year, mileageKm: vehicle.mileageKm, isSimulated: vehicle.isSimulated },
    inspection: { inspectedAt: certificate.inspectedAt?.toISOString() ?? null, findings: certificate.findings, limitations: certificate.limitations },
    checklist,
    maintenance: maintenance.map((item) => ({ id: item.id, title: item.title, status: item.status, source: item.recordSource, identityStatus: item.identityStatus, evidenceStatus: item.evidenceStatus, isSimulated: item.isSimulated, performedAt: item.performedAt?.toISOString() ?? null, registeredAt: item.createdAt.toISOString(), mileageKm: item.mileageKm, workshop: item.workshop?.name ?? null, procedures: item.procedures, parts: item.parts, evidence: item.evidences.map((e) => ({ id: e.id, type: e.type, fileName: e.fileName, mimeType: e.mimeType, sizeBytes: e.sizeBytes, sha256: e.sha256, createdAt: e.createdAt.toISOString() })) })),
    workOrders: orders.map((item) => ({ id: item.id, reference: item.reference, title: item.title, status: item.status, openedAt: item.openedAt.toISOString(), closedAt: item.closedAt?.toISOString() ?? null, evidence: item.evidences.map((e) => ({ id: e.id, type: e.type, fileName: e.fileName, mimeType: e.mimeType, sizeBytes: e.sizeBytes, sha256: e.sha256, createdAt: e.createdAt.toISOString() })) })),
    diagnostics: scans.map((scan) => ({ id: scan.id, scannedAt: scan.scannedAt.toISOString(), source: scan.source, providerKey: scan.providerKey, isSimulated: scan.isSimulated, physicalConnectionVerified: scan.physicalConnectionVerified, status: scan.status, mileageKm: scan.mileageKm, troubleCodes: scan.troubleCodes, measurements: scan.measurements.map((m) => ({ metric: m.metric, label: m.label, rawValue: m.rawValue, unit: m.unit, capturedAt: m.capturedAt.toISOString() })) })),
    evidenceIndex: evidenceIndex.map((item) => ({ id: item.id, type: item.type, fileName: item.fileName, mimeType: item.mimeType, sizeBytes: item.sizeBytes, sha256: item.sha256, createdAt: item.createdAt.toISOString(), maintenanceRecordId: item.maintenanceRecordId, workOrderId: item.workOrderId, diagnosticScanId: item.diagnosticScanId })),
    scope: "Constancia de verificación de información y evidencias vehiculares. Registra la información y evidencias revisadas; no constituye certificación oficial, peritaje, garantía mecánica ni confirmación de antecedentes legales."
  };
};

export const vehicleVerificationService = {
  async vehicleWorkspace(vehicleId: string, actor: Actor) {
    const access = await requireWorkshop(vehicleId, actor);
    const [maintenance, orders, scans, certificates, evidence] = await Promise.all([
      prisma.maintenanceRecord.findMany({ where: { vehicleId }, orderBy: { performedAt: "desc" }, take: 100, include: { procedures: true, parts: true, evidences: { select: { id: true, type: true, fileName: true, mimeType: true, sizeBytes: true, sha256: true, createdAt: true } }, workshop: { select: { name: true } } } }),
      prisma.workOrder.findMany({ where: { vehicleId, workshopId: access.workshop.id }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, reference: true, title: true, status: true, createdAt: true } }),
      prisma.diagnosticScan.findMany({ where: { vehicleId }, orderBy: { scannedAt: "desc" }, take: 50, include: { troubleCodes: { select: { code: true, severity: true, status: true } } } }),
      prisma.vehicleVerificationCertificate.findMany({ where: { vehicleId }, orderBy: { createdAt: "desc" }, take: 50, select: { id: true, seriesId: true, version: true, status: true, createdAt: true, issuedAt: true, snapshotHash: true } }),
      prisma.serviceEvidence.findMany({ where: { OR: [{ vehicleId }, { maintenanceRecord: { vehicleId } }, { workOrder: { vehicleId } }, { diagnosticScan: { vehicleId } }] }, orderBy: { createdAt: "desc" }, take: 500, select: { id: true, type: true, fileName: true, mimeType: true, sizeBytes: true, sha256: true, createdAt: true } })
    ]);
    return { vehicle: { ...access.vehicle, vin: access.vehicle.vin ? access.vehicle.vin.slice(0, 3) + "**********" + access.vehicle.vin.slice(-4) : null }, workshop: access.workshop, role: actor.role,
      maintenance: maintenance.map((item) => ({ id: item.id, title: item.title, status: item.status, source: item.recordSource, identityStatus: item.identityStatus, evidenceStatus: item.evidenceStatus, isSimulated: item.isSimulated, performedAt: item.performedAt, mileageKm: item.mileageKm, workshopName: item.workshop?.name ?? "Registro del propietario", procedures: item.procedures, parts: item.parts, evidence: item.evidences })),
      workOrders: orders, diagnostics: scans.map((s) => ({ id: s.id, source: s.source, providerKey: s.providerKey, status: s.status, scannedAt: s.scannedAt, isSimulated: s.isSimulated, physicalConnectionVerified: s.physicalConnectionVerified, mileageKm: s.mileageKm, troubleCodes: s.troubleCodes })), certificates, evidence };
  },
  async create(vehicleId: string, actor: Actor, input: VehicleVerificationInput) {
    const access = await requireWorkshop(vehicleId, actor, true);
    await validateEvidence(vehicleId, input.checklist);
    if (input.workOrderId && !await prisma.workOrder.findFirst({ where: { id: input.workOrderId, vehicleId, workshopId: access.workshop.id }, select: { id: true } })) throw new AppError(404, "WORK_ORDER_NOT_FOUND", "The work order was not found for this vehicle and workshop.");
    const certificate = await prisma.vehicleVerificationCertificate.create({ data: { seriesId: "VVC-" + randomBytes(8).toString("hex").toUpperCase(), publicToken: randomBytes(32).toString("base64url"), vehicleId, workshopId: access.workshop.id, organizationId: access.organizationId, workOrderId: input.workOrderId, createdByUserId: actor.id, inspectedAt: input.inspectedAt, findings: input.findings, limitations: input.limitations, checklist: jsonInput(input.checklist) } });
    await prisma.auditLog.create({ data: { actorUserId: actor.id, organizationId: access.organizationId, vehicleId, action: "CREATE", entityType: "VehicleVerificationCertificate", entityId: certificate.id, metadata: { status: certificate.status, version: certificate.version } } });
    return certificate;
  },
  async list(vehicleId: string, actor: Actor) { await requireWorkshop(vehicleId, actor); return prisma.vehicleVerificationCertificate.findMany({ where: { vehicleId }, orderBy: { createdAt: "desc" }, select: { id: true, seriesId: true, version: true, status: true, inspectedAt: true, createdAt: true, reviewedAt: true, issuedAt: true, revokedAt: true, findings: true, limitations: true, checklist: true, snapshotHash: true, workOrderId: true } }); },
  async get(id: string, actor: Actor) { const certificate = await requireCertificate(id, actor); const [vehicle, workshop] = await Promise.all([prisma.vehicle.findUniqueOrThrow({ where: { id: certificate.vehicleId }, select: { id: true, vin: true, plate: true, make: true, model: true, year: true, mileageKm: true, isSimulated: true } }), prisma.workshop.findUniqueOrThrow({ where: { id: certificate.workshopId }, select: { id: true, name: true, address: true } })]); return { certificate, vehicle: { ...vehicle, vin: vehicle.vin ? vehicle.vin.slice(0, 3) + "**********" + vehicle.vin.slice(-4) : null }, workshop }; },
  async update(id: string, actor: Actor, input: Partial<Omit<VehicleVerificationInput, "workOrderId">>) {
    const cert = await requireCertificate(id, actor, false, true);
    if (cert.status !== "DRAFT") throw new AppError(409, "CERTIFICATE_IMMUTABLE", "Only a draft can be edited. Create a new version for corrections.");
    if (input.checklist) await validateEvidence(cert.vehicleId, input.checklist);
    const result = await prisma.vehicleVerificationCertificate.updateMany({ where: { id, status: "DRAFT" }, data: { ...(input.inspectedAt !== undefined ? { inspectedAt: input.inspectedAt } : {}), ...(input.findings !== undefined ? { findings: input.findings } : {}), ...(input.limitations !== undefined ? { limitations: input.limitations } : {}), ...(input.checklist !== undefined ? { checklist: jsonInput(input.checklist) } : {}) } });
    if (result.count !== 1) throw new AppError(409, "CERTIFICATE_IMMUTABLE", "The draft changed state while it was being edited.");
    return prisma.vehicleVerificationCertificate.findUniqueOrThrow({ where: { id } });
  },
  async submit(id: string, actor: Actor) {
    const cert = await requireCertificate(id, actor, false, true);
    if (cert.status !== "DRAFT") throw new AppError(409, "INVALID_CERTIFICATE_STATE", "Only a draft can be submitted for review.");
    const result = await prisma.vehicleVerificationCertificate.updateMany({ where: { id, status: "DRAFT" }, data: { status: "PENDING_REVIEW" } });
    if (result.count !== 1) throw new AppError(409, "INVALID_CERTIFICATE_STATE", "The draft changed state while it was being submitted.");
    await prisma.auditLog.create({ data: { actorUserId: actor.id, organizationId: cert.organizationId, vehicleId: cert.vehicleId, action: "UPDATE", entityType: "VehicleVerificationCertificate", entityId: id, metadata: { status: "PENDING_REVIEW" } } });
    return prisma.vehicleVerificationCertificate.findUniqueOrThrow({ where: { id } });
  },
  async issue(id: string, actor: Actor) { const cert = await requireCertificate(id, actor, true, true); if (cert.status !== "PENDING_REVIEW") throw new AppError(409, "INVALID_CERTIFICATE_STATE", "Only a submitted certificate can be issued."); const workshop = await prisma.workshop.findUniqueOrThrow({ where: { id: cert.workshopId }, select: { name: true, address: true } }); const reviewer = await prisma.user.findUniqueOrThrow({ where: { id: actor.id }, select: { name: true } }); const issuedAt = new Date(); const snapshot = await makeSnapshot(cert, workshop, reviewer.name); const snapshotHash = hash(snapshot); const signature = signVehicleVerification(env.JWT_REFRESH_SECRET, cert, issuedAt, snapshotHash); const issued = await prisma.$transaction(async (tx) => { const result = await tx.vehicleVerificationCertificate.updateMany({ where: { id, status: "PENDING_REVIEW" }, data: { status: "ISSUED", reviewedByUserId: actor.id, reviewedAt: issuedAt, issuedAt, snapshot: jsonInput(snapshot), snapshotHash, signature } }); if (result.count !== 1) throw new AppError(409, "INVALID_CERTIFICATE_STATE", "The certificate changed while approval was in progress."); if (cert.supersedesId) await tx.vehicleVerificationCertificate.updateMany({ where: { id: cert.supersedesId, status: "ISSUED" }, data: { status: "SUPERSEDED" } }); await tx.auditLog.create({ data: { actorUserId: actor.id, organizationId: cert.organizationId, vehicleId: cert.vehicleId, action: "UPDATE", entityType: "VehicleVerificationCertificate", entityId: id, metadata: { status: "ISSUED", version: cert.version, snapshotHash } } }); return tx.vehicleVerificationCertificate.findUniqueOrThrow({ where: { id } }); }); return { ...issued, validationUrl: validationUrl(issued.publicToken) }; },
  async revise(id: string, actor: Actor) { const source = await requireCertificate(id, actor, true, true); if (!source.issuedAt) throw new AppError(409, "CERTIFICATE_REVISION_UNAVAILABLE", "A revision can only be created from an issued certificate."); const latest = (await prisma.vehicleVerificationCertificate.aggregate({ where: { seriesId: source.seriesId }, _max: { version: true } }))._max.version ?? source.version; return prisma.vehicleVerificationCertificate.create({ data: { seriesId: source.seriesId, version: latest + 1, vehicleId: source.vehicleId, workshopId: source.workshopId, organizationId: source.organizationId, workOrderId: source.workOrderId, createdByUserId: actor.id, publicToken: randomBytes(32).toString("base64url"), inspectedAt: source.inspectedAt, findings: source.findings, limitations: source.limitations, checklist: jsonInput(source.checklist), supersedesId: source.id } }); },
  async revoke(id: string, actor: Actor, reason: string) { const cert = await requireCertificate(id, actor, true, true); if (cert.status !== "ISSUED") throw new AppError(409, "INVALID_CERTIFICATE_STATE", "Only an issued certificate can be revoked."); return prisma.$transaction(async (tx) => { const revokedAt = new Date(); const result = await tx.vehicleVerificationCertificate.updateMany({ where: { id, status: "ISSUED" }, data: { status: "REVOKED", revokedByUserId: actor.id, revokedAt, revocationReason: reason } }); if (result.count !== 1) throw new AppError(409, "INVALID_CERTIFICATE_STATE", "The certificate changed state while revocation was in progress."); await tx.auditLog.create({ data: { actorUserId: actor.id, organizationId: cert.organizationId, vehicleId: cert.vehicleId, action: "UPDATE", entityType: "VehicleVerificationCertificate", entityId: id, metadata: { status: "REVOKED", reasonHash: hash(reason) } } }); return tx.vehicleVerificationCertificate.findUniqueOrThrow({ where: { id } }); }); },
  async publicValidate(token: string) { const cert = await prisma.vehicleVerificationCertificate.findUnique({ where: { publicToken: token } }); if (!cert?.snapshot || !cert.snapshotHash || !cert.signature || !cert.issuedAt || cert.publicAccessRevokedAt) throw new AppError(404, "CERTIFICATE_NOT_FOUND", "No verification certificate was found."); const snapshot = cert.snapshot as Record<string, any>; const integrityValid = hash(snapshot) === cert.snapshotHash && verifyVehicleVerificationSignature(env.JWT_REFRESH_SECRET, cert, cert.issuedAt, cert.snapshotHash, cert.signature); return publicVehicleVerificationView(cert, snapshot, integrityValid); },
  async privateSnapshot(id: string, actor: Actor) { const cert = await requireCertificate(id, actor); if (!cert.issuedAt || !cert.snapshot || !cert.snapshotHash || !cert.signature) throw new AppError(409, "CERTIFICATE_NOT_ISSUED", "A PDF is available only for a previously issued certificate."); const snapshot = cert.snapshot as Record<string, any>; if (hash(snapshot) !== cert.snapshotHash || !verifyVehicleVerificationSignature(env.JWT_REFRESH_SECRET, cert, cert.issuedAt, cert.snapshotHash, cert.signature)) throw new AppError(409, "CERTIFICATE_INTEGRITY_FAILED", "The certificate failed its integrity check."); return { ...publicVehicleVerificationView(cert, snapshot, true), revocationReason: cert.revocationReason, snapshot, validationUrl: validationUrl(cert.publicToken) }; }
  ,
  async ownerList(vehicleId: string, actor: Actor) {
    if (actor.role !== "VEHICLE_OWNER") throw new AppError(403, "OWNER_ACCESS_REQUIRED", "Only the current vehicle owner can view these certificates.");
    const ownership = await prisma.vehicleOwnership.findFirst({ where: { vehicleId, userId: actor.id, isCurrent: true, releasedAt: null }, select: { id: true } });
    if (!ownership) throw new AppError(404, "VEHICLE_NOT_FOUND", "The vehicle was not found in your garage.");
    return prisma.vehicleVerificationCertificate.findMany({ where: { vehicleId, status: { in: ["ISSUED", "REVOKED", "SUPERSEDED"] } }, orderBy: { createdAt: "desc" }, select: { id: true, seriesId: true, version: true, status: true, createdAt: true, issuedAt: true, revokedAt: true, publicToken: true, publicAccessRevokedAt: true } });
  },
  async ownerSnapshot(id: string, actor: Actor) {
    if (actor.role !== "VEHICLE_OWNER") throw new AppError(403, "OWNER_ACCESS_REQUIRED", "Only the current vehicle owner can download this certificate.");
    const cert = await prisma.vehicleVerificationCertificate.findUnique({ where: { id } });
    if (!cert || !await prisma.vehicleOwnership.findFirst({ where: { vehicleId: cert.vehicleId, userId: actor.id, isCurrent: true, releasedAt: null }, select: { id: true } })) throw new AppError(404, "CERTIFICATE_NOT_FOUND", "The certificate was not found in your vehicle history.");
    if (!cert.issuedAt || !cert.snapshot || !cert.snapshotHash || !cert.signature) throw new AppError(409, "CERTIFICATE_NOT_ISSUED", "This certificate is not available.");
    const snapshot = cert.snapshot as Record<string, any>;
    if (hash(snapshot) !== cert.snapshotHash || !verifyVehicleVerificationSignature(env.JWT_REFRESH_SECRET, cert, cert.issuedAt, cert.snapshotHash, cert.signature)) throw new AppError(409, "CERTIFICATE_INTEGRITY_FAILED", "The certificate failed its integrity check.");
    return { ...publicVehicleVerificationView(cert, snapshot, true), revocationReason: cert.revocationReason, snapshot, validationUrl: validationUrl(cert.publicToken) };
  },
  async ownerRevokePublicAccess(id: string, actor: Actor) {
    if (actor.role !== "VEHICLE_OWNER") throw new AppError(403, "OWNER_ACCESS_REQUIRED", "Only the current vehicle owner can revoke this public link.");
    const certificate = await prisma.vehicleVerificationCertificate.findUnique({ where: { id } });
    if (!certificate || !await prisma.vehicleOwnership.findFirst({ where: { vehicleId: certificate.vehicleId, userId: actor.id, isCurrent: true, releasedAt: null }, select: { id: true } })) throw new AppError(404, "CERTIFICATE_NOT_FOUND", "The certificate was not found in your vehicle history.");
    if (certificate.publicAccessRevokedAt) return { id: certificate.id, status: certificate.status, publicAccessRevokedAt: certificate.publicAccessRevokedAt };
    return prisma.$transaction(async (tx) => {
      const publicAccessRevokedAt = new Date();
      await tx.vehicleVerificationCertificate.update({ where: { id }, data: { publicAccessRevokedAt } });
      await tx.auditLog.create({ data: { actorUserId: actor.id, organizationId: certificate.organizationId, vehicleId: certificate.vehicleId, action: "UPDATE", entityType: "VehicleVerificationCertificate", entityId: id, metadata: { publicLinkRevoked: true } } });
      return { id, status: certificate.status, publicAccessRevokedAt };
    });
  }
};

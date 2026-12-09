import { compare } from "bcryptjs";
import { createHash } from "node:crypto";

import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAudit } from "../../shared/services/audit.service";

type Actor = { id: string; role: string };
type RequestInput = {
  type: "ACCESS" | "RECTIFICATION" | "DELETION";
  scope: string;
  description: string;
  requestedCorrection?: string;
  password: string;
};

const requireAdmin = (actor: Actor) => {
  if (actor.role !== "SUPER_ADMIN") throw new AppError(403, "FORBIDDEN", "Privacy governance is restricted to SUPER_ADMIN.");
};

const publicDocumentSelect = { id: true, type: true, version: true, title: true, content: true, contentSha256: true, effectiveAt: true, publishedAt: true } as const;
const publicRequestSelect = { id: true, type: true, status: true, scope: true, description: true, requestedCorrection: true, identityVerifiedAt: true, createdAt: true, updatedAt: true } as const;

export class PrivacyGovernanceService {
  async publishedDocuments() {
    const documents = await prisma.privacyDocument.findMany({
      where: { status: "PUBLISHED", effectiveAt: { lte: new Date() } },
      select: publicDocumentSelect,
      orderBy: [{ type: "asc" }, { publishedAt: "desc" }]
    });
    for (const document of documents) {
      if (createHash("sha256").update(document.content, "utf8").digest("hex") !== document.contentSha256) {
        throw new AppError(500, "PRIVACY_DOCUMENT_INTEGRITY_FAILURE", "A published privacy document failed its integrity check.");
      }
    }
    return documents;
  }

  async adminDocuments(actor: Actor) {
    requireAdmin(actor);
    const docs = await prisma.privacyDocument.findMany({
      select: { id: true, type: true, version: true, title: true, content: true, contentSha256: true, status: true, effectiveAt: true, publishedAt: true, publishedByUserId: true, createdAt: true },
      orderBy: [{ type: "asc" }, { createdAt: "desc" }]
    });
    await writeAudit({ actorUserId: actor.id, action: "GOVERNANCE_POLICY_VIEWED", entityType: "PrivacyDocument", entityId: "privacy-documents", metadata: { count: docs.length } });
    return docs;
  }

  async createDraft(actor: Actor, input: { type: "PRIVACY_POLICY" | "TERMS" | "NOTICE"; version: string; title: string; content: string; effectiveAt: Date }, requestId?: string) {
    requireAdmin(actor);
    const contentSha256 = createHash("sha256").update(input.content, "utf8").digest("hex");
    const document = await prisma.privacyDocument.create({
      data: { ...input, contentSha256, status: "DRAFT" },
      select: { id: true, type: true, version: true, title: true, contentSha256: true, status: true, effectiveAt: true, createdAt: true }
    });
    await writeAudit({ actorUserId: actor.id, action: "CREATE", entityType: "PrivacyDocument", entityId: document.id, requestId, metadata: { type: document.type, version: document.version, status: "DRAFT", contentSha256 } });
    return document;
  }

  async discardDraft(id: string, actor: Actor, requestId?: string) {
    requireAdmin(actor);
    return prisma.$transaction(async (transaction) => {
      const document = await transaction.privacyDocument.findUnique({ where: { id } });
      if (!document) throw new AppError(404, "PRIVACY_DOCUMENT_NOT_FOUND", "The requested document is not available.");
      if (document.status !== "DRAFT") throw new AppError(409, "PRIVACY_DOCUMENT_NOT_DRAFT", "Only draft documents can be discarded.");

      await transaction.privacyDocument.delete({ where: { id } });
      await writeAudit({ actorUserId: actor.id, action: "DELETE", entityType: "PrivacyDocument", entityId: id, requestId, metadata: { type: document.type, version: document.version, status: document.status, contentSha256: document.contentSha256, reason: "Draft discarded by super administrator." } }, transaction);
      return { id, discarded: true as const };
    });
  }

  async publishDocument(id: string, actor: Actor, input: { legalReviewConfirmed: true; rationale: string }, requestId?: string) {
    requireAdmin(actor);
    const document = await prisma.privacyDocument.findUnique({ where: { id } });
    if (!document) throw new AppError(404, "PRIVACY_DOCUMENT_NOT_FOUND", "The requested document is not available.");
    if (document.status !== "DRAFT") throw new AppError(409, "PRIVACY_DOCUMENT_NOT_DRAFT", "Only draft documents can be published.");
    if (document.effectiveAt && document.effectiveAt > new Date()) throw new AppError(422, "PRIVACY_DOCUMENT_NOT_EFFECTIVE", "A document cannot be published before its effective date.");
    if (createHash("sha256").update(document.content, "utf8").digest("hex") !== document.contentSha256) throw new AppError(409, "PRIVACY_DOCUMENT_INTEGRITY_FAILURE", "The draft changed after its integrity hash was created.");

    const published = await prisma.$transaction(async (transaction) => {
      await transaction.privacyDocument.updateMany({ where: { type: document.type, status: "PUBLISHED" }, data: { status: "RETIRED" } });
      const result = await transaction.privacyDocument.update({ where: { id }, data: { status: "PUBLISHED", publishedAt: new Date(), publishedByUserId: actor.id }, select: publicDocumentSelect });
      await writeAudit({ actorUserId: actor.id, action: "PRIVACY_DOCUMENT_PUBLISHED", entityType: "PrivacyDocument", entityId: id, requestId, metadata: { type: document.type, version: document.version, contentSha256: document.contentSha256, rationaleHash: createHash("sha256").update(input.rationale).digest("hex"), legalReviewConfirmed: input.legalReviewConfirmed } }, transaction);
      return result;
    });
    return published;
  }

  async consents(userId: string) {
    return prisma.privacyConsent.findMany({
      where: { userId },
      select: { id: true, purpose: true, status: true, method: true, grantedAt: true, revokedAt: true, createdAt: true, document: { select: { id: true, type: true, version: true, title: true, contentSha256: true } } },
      orderBy: { createdAt: "desc" },
      take: 100
    });
  }

  async setConsent(userId: string, input: { purpose: "MARKETING_EMAILS" | "PRODUCT_ANALYTICS"; documentId: string; granted: boolean }, requestId?: string) {
    const document = await prisma.privacyDocument.findFirst({ where: { id: input.documentId, type: "NOTICE", status: "PUBLISHED", effectiveAt: { lte: new Date() } }, select: { id: true } });
    if (!document) throw new AppError(422, "ACTIVE_PRIVACY_NOTICE_REQUIRED", "An effective published notice is required to record this preference.");
    const timestamp = new Date();
    const consent = await prisma.$transaction(async (transaction) => {
      const created = await transaction.privacyConsent.create({ data: { userId, documentId: document.id, purpose: input.purpose, status: input.granted ? "GRANTED" : "REVOKED", method: "PRIVACY_CENTER", requestId, grantedAt: input.granted ? timestamp : null, revokedAt: input.granted ? null : timestamp } });
      await writeAudit({ actorUserId: userId, action: "PRIVACY_CONSENT_CHANGED", entityType: "PrivacyConsent", entityId: created.id, requestId, metadata: { purpose: input.purpose, status: created.status, documentId: document.id } }, transaction);
      return created;
    });
    return consent;
  }

  async createRequest(userId: string, input: RequestInput, requestId?: string) {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, passwordHash: true, isActive: true } });
    if (!user?.isActive || !(await compare(input.password, user.passwordHash))) {
      throw new AppError(401, "REAUTHENTICATION_FAILED", "Confirm your current password to verify this privacy request.");
    }
    const created = await prisma.$transaction(async (transaction) => {
      if (input.type === "DELETION" && input.scope === "ACCOUNT") {
        await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`privacy-account-deletion:${userId}`}))::text`;
        const pending = await transaction.privacyRequest.findFirst({
          where: { subjectUserId: userId, type: "DELETION", scope: "ACCOUNT", identityVerifiedAt: { not: null }, status: { in: ["UNDER_REVIEW", "APPROVED", "PROCESSING"] } },
          select: publicRequestSelect, orderBy: { createdAt: "desc" }
        });
        if (pending) return pending;
      }
      const request = await transaction.privacyRequest.create({
        data: { subjectUserId: userId, type: input.type, status: "UNDER_REVIEW", scope: input.scope, description: input.description, requestedCorrection: input.requestedCorrection, identityVerifiedAt: new Date(), actions: { create: { actorUserId: userId, action: "REQUEST_RECEIVED", category: input.scope, outcome: "Reauthentication succeeded; request recorded for review." } } },
        select: publicRequestSelect
      });
      if (request.type === "DELETION") {
        await transaction.n8nWorkflowEvent.create({
          data: { eventKey: `privacy-request:${request.id}:created`, eventType: "PRIVACY_REQUEST_CREATED", entityId: request.id, status: request.status }
        });
      }
      await writeAudit({ actorUserId: userId, action: "PRIVACY_REQUEST_CREATED", entityType: "PrivacyRequest", entityId: request.id, requestId, metadata: { type: request.type, scope: request.scope, identityVerified: true } }, transaction);
      return request;
    });
    return created;
  }

  async myRequests(userId: string) {
    return prisma.privacyRequest.findMany({
      where: { subjectUserId: userId },
      select: { id: true, type: true, status: true, scope: true, description: true, requestedCorrection: true, identityVerifiedAt: true, dueAt: true, resolutionReason: true, completedAt: true, createdAt: true, updatedAt: true },
      orderBy: { createdAt: "desc" },
      take: 100
    });
  }

  async accessExport(userId: string, requestId: string, auditRequestId?: string) {
    const privacyRequest = await prisma.privacyRequest.findFirst({ where: { id: requestId, subjectUserId: userId }, select: { id: true, type: true, scope: true, status: true, identityVerifiedAt: true } });
    if (!privacyRequest) throw new AppError(404, "PRIVACY_REQUEST_NOT_FOUND", "The requested privacy case is not available.");
    if (privacyRequest.type !== "ACCESS" || privacyRequest.status !== "APPROVED" || !privacyRequest.identityVerifiedAt) {
      throw new AppError(409, "ACCESS_EXPORT_NOT_APPROVED", "The access request must be identity-verified and approved before its export is available.");
    }
    const profile = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, role: true, createdAt: true } });
    const includeAll = privacyRequest.scope === "ACCOUNT" || privacyRequest.scope === "OTHER";
    const include = {
      consents: includeAll || privacyRequest.scope === "CONSENTS",
      vehicles: includeAll || privacyRequest.scope === "VEHICLES",
      maintenance: includeAll || privacyRequest.scope === "MAINTENANCE",
      workOrders: includeAll || privacyRequest.scope === "WORK_ORDERS",
      evidence: includeAll || privacyRequest.scope === "DOCUMENTS"
    };
    const [consents, vehicleOwnerships, maintenanceRecords, workOrders, evidenceMetadata] = await Promise.all([
      include.consents ? prisma.privacyConsent.findMany({ where: { userId }, select: { purpose: true, status: true, method: true, grantedAt: true, revokedAt: true, createdAt: true, document: { select: { type: true, version: true, title: true, contentSha256: true } } }, orderBy: { createdAt: "asc" } }) : Promise.resolve([]),
      include.vehicles ? prisma.vehicleOwnership.findMany({ where: { userId, isCurrent: true }, select: { ownerKind: true, acquiredAt: true, vehicle: { select: { id: true, plate: true, vin: true, make: true, model: true, year: true, mileageKm: true, createdAt: true } } } }) : Promise.resolve([]),
      include.maintenance ? prisma.maintenanceRecord.findMany({ where: { createdByUserId: userId }, select: { id: true, vehicleId: true, title: true, category: true, description: true, performedAt: true, mileageKm: true, recordSource: true, createdAt: true, updatedAt: true }, orderBy: { createdAt: "asc" }, take: 2_000 }) : Promise.resolve([]),
      include.workOrders ? prisma.workOrder.findMany({ where: { createdByUserId: userId }, select: { id: true, reference: true, vehicleId: true, status: true, title: true, description: true, openedAt: true, closedAt: true, createdAt: true }, orderBy: { createdAt: "asc" }, take: 2_000 }) : Promise.resolve([]),
      include.evidence ? prisma.serviceEvidence.findMany({ where: { uploadedByUserId: userId }, select: { id: true, type: true, fileName: true, mimeType: true, sizeBytes: true, sha256: true, createdAt: true }, orderBy: { createdAt: "asc" }, take: 2_000 }) : Promise.resolve([])
    ]);
    if (!profile) throw new AppError(404, "USER_NOT_FOUND", "The account is not available.");
    const exportData = {
      schemaVersion: "engrain-personal-data-export-v1",
      generatedAt: new Date().toISOString(),
      request: { id: privacyRequest.id, scope: privacyRequest.scope, approved: true },
      profile: { id: profile.id, name: profile.name, email: profile.email, role: profile.role, createdAt: profile.createdAt },
      includedCategories: ["PROFILE", ...Object.entries(include).filter(([, selected]) => selected).map(([category]) => category.toUpperCase())],
      ...(include.consents ? { consents } : {}),
      ...(include.vehicles ? { currentVehicleOwnerships: vehicleOwnerships } : {}),
      ...(include.maintenance ? { maintenanceRecordsCreatedByUser: maintenanceRecords } : {}),
      ...(include.workOrders ? { workOrdersCreatedByUser: workOrders } : {}),
      ...(include.evidence ? { evidenceMetadataUploadedByUser: evidenceMetadata } : {}),
      exclusions: ["Passwords, password-reset tokens, session and bearer tokens are never exported.", "Data about other people, workshop business records not created by this user, binary files, storage credentials and confidential third-party documents are excluded.", "This export is limited to the current account and categories represented in this request; it is not a legal determination of the complete scope of access rights."]
    };
    await prisma.$transaction(async (transaction) => {
      await transaction.privacyRequestAction.create({ data: { requestId, actorUserId: userId, action: "ACCESS_EXPORT_DELIVERED", category: privacyRequest.scope, outcome: "Authorized account export generated and returned directly over the authenticated API." } });
      await writeAudit({ actorUserId: userId, action: "PRIVACY_DATA_EXPORTED", entityType: "PrivacyRequest", entityId: requestId, requestId: auditRequestId, metadata: { scope: privacyRequest.scope, includedCategories: exportData.includedCategories, recordCounts: { vehicleOwnerships: vehicleOwnerships.length, maintenanceRecords: maintenanceRecords.length, workOrders: workOrders.length, evidenceMetadata: evidenceMetadata.length, consents: consents.length } } }, transaction);
    });
    return exportData;
  }

  async acknowledgeAccessExport(userId: string, requestId: string, auditRequestId?: string) {
    const privacyRequest = await prisma.privacyRequest.findFirst({ where: { id: requestId, subjectUserId: userId }, select: { id: true, type: true, status: true } });
    if (!privacyRequest) throw new AppError(404, "PRIVACY_REQUEST_NOT_FOUND", "The requested privacy case is not available.");
    if (privacyRequest.type !== "ACCESS" || privacyRequest.status !== "APPROVED") throw new AppError(409, "ACCESS_EXPORT_NOT_APPROVED", "Only an approved access request can be acknowledged.");
    const generated = await prisma.privacyRequestAction.findFirst({ where: { requestId, actorUserId: userId, action: "ACCESS_EXPORT_DELIVERED" }, select: { id: true } });
    if (!generated) throw new AppError(409, "ACCESS_EXPORT_NOT_GENERATED", "Download the authenticated export before acknowledging delivery.");
    return prisma.$transaction(async (transaction) => {
      const completed = await transaction.privacyRequest.updateMany({ where: { id: requestId, subjectUserId: userId, status: "APPROVED" }, data: { status: "COMPLETED", completedAt: new Date() } });
      if (!completed.count) throw new AppError(409, "ACCESS_EXPORT_ALREADY_COMPLETED", "This access request has already been completed or changed.");
      await transaction.privacyRequestAction.create({ data: { requestId, actorUserId: userId, action: "ACCESS_EXPORT_ACKNOWLEDGED", outcome: "The authenticated requester acknowledged the export download." } });
      await writeAudit({ actorUserId: userId, action: "PRIVACY_DATA_EXPORTED", entityType: "PrivacyRequest", entityId: requestId, requestId: auditRequestId, metadata: { event: "request-completed-after-download-acknowledgement" } }, transaction);
      return { id: requestId, status: "COMPLETED" as const };
    });
  }

  async adminRequests(actor: Actor, input: { limit: number; type?: string; status?: string }) {
    requireAdmin(actor);
    const [requests, counts] = await Promise.all([
      prisma.privacyRequest.findMany({
        where: { ...(input.type ? { type: input.type as never } : {}), ...(input.status ? { status: input.status as never } : {}) },
        select: { id: true, type: true, status: true, scope: true, description: true, requestedCorrection: true, identityVerifiedAt: true, assignedToUserId: true, dueAt: true, createdAt: true, updatedAt: true, subject: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "desc" }, take: input.limit
      }),
      prisma.privacyRequest.groupBy({ by: ["status"], _count: { _all: true } })
    ]);
    await writeAudit({ actorUserId: actor.id, action: "GOVERNANCE_POLICY_VIEWED", entityType: "PrivacyRequest", entityId: "privacy-queue", metadata: { count: requests.length } });
    return { requests, counts: Object.fromEntries(counts.map((item) => [item.status, item._count._all])) };
  }

  async deletionImpact(id: string, actor: Actor, requestId?: string) {
    requireAdmin(actor);
    const privacyRequest = await prisma.privacyRequest.findUnique({ where: { id }, select: { id: true, type: true, status: true, subjectUserId: true, identityVerifiedAt: true } });
    if (!privacyRequest) throw new AppError(404, "PRIVACY_REQUEST_NOT_FOUND", "The requested privacy case is not available.");
    if (privacyRequest.type !== "DELETION" || !privacyRequest.subjectUserId) throw new AppError(409, "DELETION_IMPACT_NOT_AVAILABLE", "This request has no linked account eligible for impact analysis.");
    if (!privacyRequest.identityVerifiedAt || !["UNDER_REVIEW", "APPROVED"].includes(privacyRequest.status)) throw new AppError(409, "DELETION_IMPACT_NOT_AVAILABLE", "Only an identity-verified deletion request under review or approved can be analyzed.");
    const userId = privacyRequest.subjectUserId;
    const [currentVehicles, maintenanceRecords, workOrders, uploadedEvidence, activeSessions, activePassports, conversations] = await Promise.all([
      prisma.vehicleOwnership.count({ where: { userId, isCurrent: true } }),
      prisma.maintenanceRecord.count({ where: { createdByUserId: userId } }),
      prisma.workOrder.count({ where: { createdByUserId: userId } }),
      prisma.serviceEvidence.count({ where: { uploadedByUserId: userId } }),
      prisma.authSession.count({ where: { userId, revokedAt: null } }),
      prisma.vehiclePassport.count({ where: { createdByUserId: userId, status: "ACTIVE" } }),
      prisma.aIConversation.count({ where: { userId } })
    ]);
    const counts = { currentVehicles, maintenanceRecordsCreated: maintenanceRecords, workOrdersCreated: workOrders, evidenceMetadataUploaded: uploadedEvidence, activeSessions, activePassports, aiConversations: conversations };
    await prisma.$transaction(async (transaction) => {
      await transaction.privacyRequestAction.create({ data: { requestId: id, actorUserId: actor.id, action: "DELETION_IMPACT_DRY_RUN", outcome: "Read-only dependency counts generated; no data were changed.", metadata: counts } });
      await writeAudit({ actorUserId: actor.id, action: "GOVERNANCE_POLICY_VIEWED", entityType: "PrivacyRequest", entityId: id, requestId, metadata: { operation: "deletion-impact-dry-run", changesApplied: false } }, transaction);
    });
    return { mode: "DRY_RUN" as const, changesApplied: false as const, generatedAt: new Date().toISOString(), counts, unresolvedCategories: ["Invoices and accounting retention", "Documents and evidence linked to third parties", "Workshop and vehicle history", "External n8n or provider copies", "Legal retention periods"] };
  }

  async reviewRequest(id: string, actor: Actor, input: { status: "APPROVED" | "REJECTED"; rationale: string }, requestId?: string) {
    requireAdmin(actor);
    const current = await prisma.privacyRequest.findUnique({ where: { id }, select: { id: true, type: true, status: true, subjectUserId: true, identityVerifiedAt: true } });
    if (!current) throw new AppError(404, "PRIVACY_REQUEST_NOT_FOUND", "The requested privacy case is not available.");
    if (current.status !== "UNDER_REVIEW") throw new AppError(409, "INVALID_PRIVACY_REQUEST_TRANSITION", "Only a request under review can be approved or rejected.");
    if (input.status === "APPROVED" && !current.identityVerifiedAt) throw new AppError(409, "PRIVACY_IDENTITY_VERIFICATION_REQUIRED", "An identity-verified request is required before approval.");
    const reviewed = await prisma.$transaction(async (transaction) => {
      const result = await transaction.privacyRequest.update({ where: { id }, data: { status: input.status, assignedToUserId: actor.id, resolutionReason: input.rationale }, select: { id: true, type: true, status: true, scope: true, resolutionReason: true, updatedAt: true } });
      await transaction.privacyRequestAction.create({ data: { requestId: id, actorUserId: actor.id, action: input.status, category: current.type, outcome: input.rationale } });
      if (current.type === "DELETION") {
        await transaction.n8nWorkflowEvent.create({
          data: { eventKey: `privacy-request:${id}:${input.status.toLowerCase()}`, eventType: "PRIVACY_REQUEST_REVIEWED", entityId: id, status: input.status }
        });
      }
      if (current.subjectUserId) await transaction.notification.upsert({
        where: { dedupeKey: `privacy-request-status:${id}:${input.status}` },
        create: { userId: current.subjectUserId, type: "SYSTEM", title: "Actualización de solicitud de privacidad", body: input.status === "APPROVED" ? current.type === "DELETION" ? "La revisión administrativa avanzó tu solicitud. La aprobación no confirma que la cuenta haya sido eliminada." : "La revisión administrativa aprobó tu solicitud. Consulta el centro de privacidad para continuar." : "La solicitud recibió una decisión administrativa. Consulta el motivo en el centro de privacidad.", data: { privacyRequestId: id, status: input.status }, dedupeKey: `privacy-request-status:${id}:${input.status}` },
        update: {}
      });
      await writeAudit({ actorUserId: actor.id, action: "PRIVACY_REQUEST_REVIEWED", entityType: "PrivacyRequest", entityId: id, requestId, metadata: { type: current.type, status: input.status, rationaleHash: createHash("sha256").update(input.rationale).digest("hex") } }, transaction);
      return result;
    });
    return reviewed;
  }
}

export const privacyGovernanceService = new PrivacyGovernanceService();

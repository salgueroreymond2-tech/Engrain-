import type { AIDecisionLogType, AIExecutionStatus, AIModelRegistryStatus, UserRole } from "../../generated/prisma/client";
import { createHash } from "node:crypto";

import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAudit } from "../../shared/services/audit.service";
import { governanceBootstrapService } from "./governance-bootstrap.service";

type Actor = { id: string; role: UserRole };
type ListInput = { limit: number; vehicleId?: string; organizationId?: string; type?: AIDecisionLogType; executionStatus?: AIExecutionStatus };

const adminOnly = (actor: Actor) => {
  if (actor.role !== "SUPER_ADMIN") throw new AppError(403, "FORBIDDEN", "Trust Center is restricted to SUPER_ADMIN users.");
};

export class GovernanceService {
  private async prepare(actor: Actor) {
    adminOnly(actor);
    await governanceBootstrapService.ensureBaseline();
  }

  private auditView(actor: Actor, action: "GOVERNANCE_POLICY_VIEWED" | "GOVERNANCE_RISK_VIEWED" | "GOVERNANCE_AI_LOG_VIEWED" | "GOVERNANCE_DATA_INVENTORY_VIEWED" | "GOVERNANCE_AUDIT_LOG_VIEWED", entityType: string, requestId?: string) {
    return writeAudit({ actorUserId: actor.id, action, entityType, entityId: "trust-center", requestId, metadata: { access: "SUPER_ADMIN", minimizedResponse: true } });
  }

  async models(actor: Actor, requestId?: string) {
    await this.prepare(actor);
    const models = await prisma.aIModelRegistry.findMany({
      select: { id: true, provider: true, modelIdentifier: true, version: true, purpose: true, limitations: true, permittedDataCategories: true, externalProcessing: true, status: true, approvedByUserId: true, approvedAt: true, createdAt: true, updatedAt: true },
      orderBy: [{ provider: "asc" }, { modelIdentifier: "asc" }]
    });
    await this.auditView(actor, "GOVERNANCE_AI_LOG_VIEWED", "AIModelRegistry", requestId);
    return models;
  }

  async setModelApproval(id: string, actor: Actor, input: { status: "ACTIVE" | "SUSPENDED" | "RETIRED"; rationale: string; externalReviewConfirmed: boolean }, requestId?: string) {
    await this.prepare(actor);
    const current = await prisma.aIModelRegistry.findUnique({ where: { id } });
    if (!current) throw new AppError(404, "AI_MODEL_NOT_FOUND", "The requested model is not available.");
    if (input.status === "ACTIVE" && current.externalProcessing && !input.externalReviewConfirmed) {
      throw new AppError(422, "EXTERNAL_REVIEW_CONFIRMATION_REQUIRED", "Confirm the external provider review before activating this model.");
    }
    const model = await prisma.$transaction(async (transaction) => {
      const updated = await transaction.aIModelRegistry.update({
        where: { id },
        data: {
          status: input.status as AIModelRegistryStatus,
          approvedByUserId: input.status === "ACTIVE" ? actor.id : null,
          approvedAt: input.status === "ACTIVE" ? new Date() : null
        },
        select: { id: true, provider: true, modelIdentifier: true, version: true, status: true, externalProcessing: true, approvedByUserId: true, approvedAt: true, updatedAt: true }
      });
      await writeAudit({
        actorUserId: actor.id,
        action: "GOVERNANCE_HUMAN_REVIEWED",
        entityType: "AIModelRegistry",
        entityId: updated.id,
        requestId,
        metadata: { provider: updated.provider, modelIdentifier: updated.modelIdentifier, version: updated.version, status: updated.status, rationaleHash: createHash("sha256").update(input.rationale).digest("hex"), externalReviewConfirmed: input.externalReviewConfirmed }
      }, transaction);
      return updated;
    });
    return model;
  }

  async decisionLogs(actor: Actor, input: ListInput, requestId?: string) {
    await this.prepare(actor);
    const logs = await prisma.aIDecisionLog.findMany({
      where: { ...(input.vehicleId ? { vehicleId: input.vehicleId } : {}), ...(input.organizationId ? { organizationId: input.organizationId } : {}), ...(input.type ? { type: input.type } : {}), ...(input.executionStatus ? { executionStatus: input.executionStatus } : {}) },
      select: {
        id: true, aiQueryLogId: true, decisionRecordId: true, requestedByUserId: true, organizationId: true, vehicleId: true, type: true, executionStatus: true,
        inputHash: true, outputHash: true, outcomeCode: true, authorizedContextOnly: true, personalDataMinimized: true, promptInjectionDetected: true,
        toolAccessScope: true, fallbackUsed: true, latencyMs: true, riskFlags: true, createdAt: true,
        modelRegistry: { select: { provider: true, modelIdentifier: true, version: true, status: true, externalProcessing: true } },
        humanReviews: { select: { id: true, reviewerUserId: true, outcome: true, rationale: true, createdAt: true }, orderBy: { createdAt: "desc" } }
      },
      orderBy: { createdAt: "desc" },
      take: input.limit
    });
    await this.auditView(actor, "GOVERNANCE_AI_LOG_VIEWED", "AIDecisionLog", requestId);
    return logs;
  }

  async humanReviews(actor: Actor, limit: number, requestId?: string) {
    await this.prepare(actor);
    const reviews = await prisma.aIHumanReview.findMany({
      select: { id: true, reviewerUserId: true, outcome: true, rationale: true, createdAt: true, decisionLog: { select: { id: true, type: true, outcomeCode: true, executionStatus: true, createdAt: true } } },
      orderBy: { createdAt: "desc" },
      take: limit
    });
    await this.auditView(actor, "GOVERNANCE_AI_LOG_VIEWED", "AIHumanReview", requestId);
    return reviews;
  }

  async createHumanReview(id: string, actor: Actor, input: { outcome: "ACCEPTED" | "REJECTED" | "ESCALATED"; rationale: string }, requestId?: string) {
    await this.prepare(actor);
    const decisionLog = await prisma.aIDecisionLog.findUnique({ where: { id }, select: { id: true, vehicleId: true, organizationId: true } });
    if (!decisionLog) throw new AppError(404, "AI_DECISION_LOG_NOT_FOUND", "The requested AI decision log is not available.");
    const review = await prisma.$transaction(async (transaction) => {
      const created = await transaction.aIHumanReview.create({ data: { decisionLogId: id, reviewerUserId: actor.id, outcome: input.outcome, rationale: input.rationale } });
      await writeAudit({
        actorUserId: actor.id,
        vehicleId: decisionLog.vehicleId ?? undefined,
        organizationId: decisionLog.organizationId ?? undefined,
        action: "GOVERNANCE_HUMAN_REVIEWED",
        entityType: "AIHumanReview",
        entityId: created.id,
        requestId,
        metadata: { decisionLogId: id, outcome: input.outcome, access: "SUPER_ADMIN" }
      }, transaction);
      return created;
    });
    return review;
  }

  async risks(actor: Actor, limit: number, requestId?: string) {
    await this.prepare(actor);
    const risks = await prisma.riskRegistry.findMany({
      select: { id: true, code: true, title: true, description: true, category: true, severity: true, status: true, mitigationPlan: true, residualRisk: true, ownerUserId: true, reviewDueAt: true, createdAt: true, updatedAt: true },
      orderBy: [{ severity: "desc" }, { code: "asc" }],
      take: limit
    });
    await this.auditView(actor, "GOVERNANCE_RISK_VIEWED", "RiskRegistry", requestId);
    return risks;
  }

  async dataInventory(actor: Actor, requestId?: string) {
    await this.prepare(actor);
    const inventory = await prisma.dataInventory.findMany({
      select: { id: true, assetKey: true, name: true, purpose: true, dataCategories: true, classification: true, storageLocation: true, residencyNote: true, accessRoles: true, externalRecipients: true, retentionNote: true, safeguards: true, createdAt: true, updatedAt: true },
      orderBy: { assetKey: "asc" }
    });
    await this.auditView(actor, "GOVERNANCE_DATA_INVENTORY_VIEWED", "DataInventory", requestId);
    return inventory;
  }

  async policies(actor: Actor, requestId?: string) {
    await this.prepare(actor);
    const policies = await prisma.governancePolicy.findMany({
      select: { id: true, policyKey: true, version: true, title: true, scope: true, content: true, status: true, effectiveAt: true, approvedByUserId: true, createdAt: true, updatedAt: true },
      orderBy: [{ policyKey: "asc" }, { version: "desc" }]
    });
    await this.auditView(actor, "GOVERNANCE_POLICY_VIEWED", "GovernancePolicy", requestId);
    return policies;
  }

  async auditLogs(actor: Actor, limit: number, requestId?: string) {
    await this.prepare(actor);
    const logs = await prisma.auditLog.findMany({
      select: { id: true, actorUserId: true, organizationId: true, vehicleId: true, action: true, entityType: true, entityId: true, requestId: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: limit
    });
    await this.auditView(actor, "GOVERNANCE_AUDIT_LOG_VIEWED", "AuditLog", requestId);
    return logs;
  }
}

export const governanceService = new GovernanceService();

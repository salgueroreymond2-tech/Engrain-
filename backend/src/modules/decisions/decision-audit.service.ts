import { type Prisma, type UserRole } from "../../generated/prisma/client";

import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAudit } from "../../shared/services/audit.service";
import type { ClefIntegrationStatus, PolicyDecision } from "./decision.types";

type Actor = { id: string; role: UserRole };

type PersistDecisionInput = {
  vehicleId: string;
  organizationId: string | null;
  actor: Actor;
  subjectType: "VEHICLE_INCIDENT" | "DOCUMENT" | "HISTORY";
  subjectId?: string;
  inputHash: string;
  decision: PolicyDecision;
  fallbackUsed: boolean;
  integrationStatus: ClefIntegrationStatus;
  latencyMs: number;
  requestId?: string;
};

const jsonValue = (value: Record<string, unknown>): Prisma.InputJsonValue => value as Prisma.InputJsonValue;

export class DecisionAuditService {
  async persist(input: PersistDecisionInput) {
    return prisma.$transaction(async (transaction) => {
      const decision = await transaction.decisionRecord.create({
        data: {
          vehicleId: input.vehicleId,
          organizationId: input.organizationId,
          requestedByUserId: input.actor.id,
          subjectType: input.subjectType,
          subjectId: input.subjectId,
          inputHash: input.inputHash,
          category: input.decision.category,
          priority: input.decision.priority,
          responsibleDepartment: input.decision.responsibleDepartment,
          recommendedAction: input.decision.recommendedAction,
          confidence: input.decision.confidence,
          requiresHumanReview: input.decision.requiresHumanReview,
          provider: input.decision.provider,
          model: input.decision.model,
          providerResponse: jsonValue({
            ...(input.decision.providerResponse ?? {}),
            reasonCodes: input.decision.reasonCodes,
            integrationStatus: input.integrationStatus
          }),
          policyVersion: "decision-policy-v1",
          fallbackUsed: input.fallbackUsed,
          latencyMs: input.latencyMs
        }
      });
      await writeAudit({
        actorUserId: input.actor.id,
        organizationId: input.organizationId ?? undefined,
        vehicleId: input.vehicleId,
        action: "DECISION_REQUESTED",
        entityType: "DecisionRecord",
        entityId: decision.id,
        requestId: input.requestId,
        metadata: { provider: decision.provider, model: decision.model, fallbackUsed: input.fallbackUsed, integrationStatus: input.integrationStatus, latencyMs: input.latencyMs }
      }, transaction);
      return decision;
    });
  }

  async review(decisionId: string, actor: Actor, status: "ACCEPTED" | "REJECTED", reviewNote: string, requestId?: string) {
    return prisma.$transaction(async (transaction) => {
      const current = await transaction.decisionRecord.findUnique({ where: { id: decisionId } });
      if (!current) throw new AppError(404, "DECISION_NOT_FOUND", "The requested decision is not available.");
      if (current.reviewStatus !== "PENDING_REVIEW") throw new AppError(409, "DECISION_ALREADY_REVIEWED", "This decision already has a human review.");
      const reviewed = await transaction.decisionRecord.update({
        where: { id: decisionId },
        data: { reviewStatus: status, reviewedByUserId: actor.id, reviewedAt: new Date(), reviewNote }
      });
      await writeAudit({
        actorUserId: actor.id,
        organizationId: current.organizationId ?? undefined,
        vehicleId: current.vehicleId ?? undefined,
        action: "DECISION_REVIEWED",
        entityType: "DecisionRecord",
        entityId: decisionId,
        requestId,
        metadata: { status }
      }, transaction);
      return reviewed;
    });
  }
}

export const decisionAuditService = new DecisionAuditService();

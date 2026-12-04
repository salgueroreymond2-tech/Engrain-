import { createHash } from "node:crypto";
import type { DecisionRecord, DecisionSubjectType, UserRole } from "../../generated/prisma/client";

import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { mayManageVehicle } from "../vehicles/vehicle-access.policy";
import { vehicleService } from "../vehicles/vehicle.service";
import { promptInjectionSignals } from "../rag/text-extraction.service";
import { aiGovernanceLoggingService } from "../governance/ai-governance-logging.service";
import { decisionAuditService } from "./decision-audit.service";
import { ClefProvider } from "./clef.provider";
import { decisionPolicyService } from "./decision-policy.service";
import { RuleBasedDecisionProvider } from "./rule-based-decision.provider";
import type { ClefIntegrationStatus, DecisionActor, DecisionContext, PolicyDecision } from "./decision.types";

type CreateDecisionInput = { subjectType: DecisionSubjectType; subjectId?: string; description: string; documentText?: string };

const inputDigest = (input: CreateDecisionInput) => createHash("sha256").update(JSON.stringify(input)).digest("hex");
const integrationStatusFrom = (record: DecisionRecord): ClefIntegrationStatus => {
  const response = record.providerResponse;
  if (response && typeof response === "object" && !Array.isArray(response)) {
    const value = (response as Record<string, unknown>).integrationStatus;
    if (value === "ACTIVE" || value === "PENDING_CREDENTIALS" || value === "FALLBACK_AFTER_ERROR" || value === "BLOCKED_BY_SAFETY_POLICY") return value;
  }
  return record.provider === "CLEF" ? "ACTIVE" : "PENDING_CREDENTIALS";
};

const responseFor = (record: DecisionRecord) => ({
  id: record.id,
  vehicleId: record.vehicleId,
  subjectType: record.subjectType,
  subjectId: record.subjectId,
  category: record.category,
  priority: record.priority,
  responsibleDepartment: record.responsibleDepartment,
  recommendedAction: record.recommendedAction,
  ...(record.confidence === null ? {} : { confidence: record.confidence }),
  requiresHumanReview: record.requiresHumanReview,
  provider: record.provider,
  model: record.model,
  timestamp: record.createdAt,
  latencyMs: record.latencyMs,
  fallbackUsed: record.fallbackUsed,
  clefIntegrationStatus: integrationStatusFrom(record),
  review: { status: record.reviewStatus, reviewedAt: record.reviewedAt, reviewedByUserId: record.reviewedByUserId, note: record.reviewNote },
  limitations: [
    "La clasificación es una recomendación de apoyo y requiere revisión humana autorizada.",
    "No certifica el estado mecánico, confirma reparaciones, atribuye fraude ni autoriza transferencias."
  ]
});

export class DecisionService {
  private readonly clefProvider = new ClefProvider();
  private readonly ruleBasedProvider = new RuleBasedDecisionProvider();

  private async contextFor(vehicleId: string, input: CreateDecisionInput): Promise<DecisionContext> {
    const [vehicle, diagnostics, mileageLogs, maintenanceCount] = await Promise.all([
      prisma.vehicle.findUnique({ where: { id: vehicleId }, select: { id: true, make: true, model: true, year: true, mileageKm: true, registeredOrganizationId: true } }),
      prisma.diagnosticScan.findMany({
        where: { vehicleId },
        select: { id: true, scannedAt: true, isSimulated: true, troubleCodes: { select: { code: true, severity: true, description: true } } },
        orderBy: { scannedAt: "desc" },
        take: 20
      }),
      prisma.vehicleMileageLog.findMany({
        where: { vehicleId },
        select: { id: true, mileageKm: true, recordedAt: true, inconsistencyDetected: true, inconsistencyReason: true },
        orderBy: { recordedAt: "desc" },
        take: 100
      }),
      prisma.maintenanceRecord.count({ where: { vehicleId } })
    ]);
    if (!vehicle) throw new AppError(404, "VEHICLE_NOT_FOUND", "The requested vehicle does not exist.");
    return { vehicle, ...input, diagnostics, mileageLogs, maintenanceCount };
  }

  async create(vehicleId: string, input: CreateDecisionInput, actor: DecisionActor, requestId?: string) {
    await vehicleService.accessFor(vehicleId, actor);
    const startedAt = Date.now();
    const context = await this.contextFor(vehicleId, input);
    const safetySignals = [
      ...promptInjectionSignals(input.description),
      ...(input.documentText ? promptInjectionSignals(input.documentText) : [])
    ];
    let proposed: PolicyDecision | undefined;
    let fallbackUsed = false;
    let integrationStatus: ClefIntegrationStatus = "PENDING_CREDENTIALS";

    if (safetySignals.length) {
      integrationStatus = "BLOCKED_BY_SAFETY_POLICY";
    } else if (this.clefProvider.isConfigured()) {
      try {
        proposed = await decisionPolicyService.apply(context, await this.clefProvider.decide(context));
        integrationStatus = "ACTIVE";
      } catch {
        fallbackUsed = true;
        integrationStatus = "FALLBACK_AFTER_ERROR";
      }
    }
    if (!proposed) proposed = await decisionPolicyService.apply(context, await this.ruleBasedProvider.decide(context));

    const record = await decisionAuditService.persist({
      vehicleId,
      organizationId: context.vehicle.registeredOrganizationId,
      actor,
      subjectType: input.subjectType,
      subjectId: input.subjectId,
      inputHash: inputDigest(input),
      decision: proposed,
      fallbackUsed,
      integrationStatus,
      latencyMs: Date.now() - startedAt,
      requestId
    });
    await aiGovernanceLoggingService.recordVehicleDecision({ record, promptInjectionSignals: safetySignals });
    return responseFor(record);
  }

  private async readableDecision(id: string, actor: DecisionActor) {
    const decision = await prisma.decisionRecord.findUnique({ where: { id } });
    if (!decision) throw new AppError(404, "DECISION_NOT_FOUND", "The requested decision is not available.");
    if (decision.vehicleId) await vehicleService.accessFor(decision.vehicleId, actor);
    else if (actor.role !== "SUPER_ADMIN" && decision.requestedByUserId !== actor.id) throw new AppError(404, "DECISION_NOT_FOUND", "The requested decision is not available.");
    return decision;
  }

  async get(id: string, actor: DecisionActor) {
    return responseFor(await this.readableDecision(id, actor));
  }

  async listVehicle(vehicleId: string, actor: DecisionActor) {
    await vehicleService.accessFor(vehicleId, actor);
    const decisions = await prisma.decisionRecord.findMany({ where: { vehicleId }, orderBy: { createdAt: "desc" }, take: 100 });
    return decisions.map(responseFor);
  }

  async review(id: string, actor: DecisionActor, input: { status: "ACCEPTED" | "REJECTED"; reviewNote: string }, requestId?: string) {
    const decision = await this.readableDecision(id, actor);
    if (!decision.vehicleId) throw new AppError(403, "FORBIDDEN", "Only vehicle-linked decisions may be reviewed in this MVP.");
    const access = await vehicleService.accessFor(decision.vehicleId, actor);
    if (!mayManageVehicle(access)) throw new AppError(403, "FORBIDDEN", "Manage access is required to record a human decision review.");
    const reviewed = await decisionAuditService.review(id, actor, input.status, input.reviewNote, requestId);
    return responseFor(reviewed);
  }
}

export const decisionService = new DecisionService();

import { createHash } from "node:crypto";
import { APIError, APITimeoutError, RateLimitError } from "@typesafe-ai/sdk";
import { AIModelRegistryStatus, type Prisma, type UserRole } from "@prisma/client";

import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAudit } from "../../shared/services/audit.service";
import { promptInjectionSignals } from "../rag/text-extraction.service";
import { mayServiceVehicle } from "../vehicles/vehicle-access.policy";
import { vehicleService } from "../vehicles/vehicle.service";
import { typeSafeJevProvider, type JevTriageResult, type TriageProviderInput, TypeSafeJevProvider } from "./type-safe-jev.provider";
import { vehicleTriagePolicyService } from "./vehicle-triage-policy.service";
import type { TriageReportInput, TriageReviewInput } from "./vehicle-triage.schemas";

type Actor = { id: string; role: UserRole };
type ReportSource = "OWNER" | "WORKSHOP" | "OBD2" | "SIMULATOR";
type SafeProviderFailure = "JEV_TIMEOUT" | "JEV_RATE_LIMITED" | "JEV_PROVIDER_ERROR" | "JEV_INVALID_RESPONSE" | "JEV_NETWORK_ERROR";

const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const asJson = (value: unknown): Prisma.InputJsonValue => value as Prisma.InputJsonValue;
const reportSourceMap: Record<TriageReportInput["origenReporte"], ReportSource> = {
  PROPIETARIO: "OWNER",
  TALLER: "WORKSHOP",
  OBD2: "OBD2",
  SIMULADOR: "SIMULATOR"
};
const reportSnapshot = (input: TriageReportInput) => ({
  descripcionProblema: input.descripcionProblema,
  kilometrajeActual: input.kilometrajeActual ?? null,
  tipoVehiculo: input.tipoVehiculo,
  codigosOBD: input.codigosOBD.map((code) => code.toUpperCase()),
  sintomas: input.sintomas,
  observacionesMecanico: input.observacionesMecanico ?? null,
  origenReporte: input.origenReporte
});

const normalizeExternalText = (value: string) => value
  .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[correo omitido]")
  .replace(/(?:\+?506[\s-]?)?(?:[2-8]\d{3}[\s-]?\d{4})\b/g, "[teléfono omitido]")
  .replace(/\b[A-HJ-NPR-Z0-9]{17}\b/gi, "[VIN omitido]")
  .replace(/\b(?:placa|plate|matr[ií]cula)\s*(?:n(?:ú|u)mero\s*)?[:#-]?\s*[A-Z0-9-]{3,12}\b/gi, "[placa omitida]")
  .replace(/\b(?:soy|me llamo|mi nombre es|el propietario es|la propietaria es|contactar a)\s+[\p{L}][\p{L}'-]*(?:\s+[\p{L}][\p{L}'-]*){0,2}/giu, "[identidad omitida]")
  .slice(0, 2_000);

const providerFailureCode = (error: unknown): SafeProviderFailure => {
  if (error instanceof APITimeoutError) return "JEV_TIMEOUT";
  if (error instanceof RateLimitError) return "JEV_RATE_LIMITED";
  if (error instanceof APIError) return "JEV_PROVIDER_ERROR";
  if (error instanceof Error && error.message === "JEV_INVALID_RESPONSE") return "JEV_INVALID_RESPONSE";
  return "JEV_NETWORK_ERROR";
};

const outputFor = (evaluation: {
  id: string;
  vehicleId: string | null;
  organizationId: string | null;
  reportSource: ReportSource;
  isSimulated: boolean;
  inputSnapshot: Prisma.JsonValue;
  provider: "TYPESAFE" | "RULE_BASED";
  model: string;
  modelVersion: string;
  maintenanceType: string;
  maintenanceConfidence: number | null;
  urgencyScore: number | null;
  urgencyProbabilities: Prisma.JsonValue;
  roadSafetyRisk: number | null;
  towingProbability: number | null;
  requiresHumanReview: boolean;
  safetyAlert: boolean;
  manualFallback: boolean;
  fallbackReason: string | null;
  deterministicPolicyFlags: Prisma.JsonValue;
  warnings: Prisma.JsonValue;
  reviewStatus: string;
  requestHash: string;
  outputSnapshot: Prisma.JsonValue;
  latencyMs: number | null;
  createdAt: Date;
  reviewedAt: Date | null;
  decisionLog?: { humanReviews: Array<{ id: string; reviewerUserId: string; outcome: string; confirmedMaintenanceType: string | null; rationale: string; createdAt: Date }> } | null;
}) => {
  const snapshot = evaluation.outputSnapshot as Record<string, unknown>;
  return {
    id: evaluation.id,
    vehicleId: evaluation.vehicleId,
    organizationId: evaluation.organizationId,
    report: { ...(evaluation.inputSnapshot as Record<string, unknown>), reportSource: evaluation.reportSource, isSimulated: evaluation.isSimulated },
    classification: {
      provider: evaluation.provider,
      model: evaluation.model,
      modelVersion: evaluation.modelVersion,
      maintenanceType: (snapshot.jev as Record<string, unknown> | null)?.maintenanceType ?? null,
      maintenanceConfidence: evaluation.maintenanceConfidence,
      jev: snapshot.jev ?? null
    },
    probabilities: {
      urgencyScore: evaluation.urgencyScore,
      urgency: evaluation.urgencyProbabilities,
      roadSafetyRisk: evaluation.roadSafetyRisk,
      towing: evaluation.towingProbability
    },
    policy: {
      maintenanceType: evaluation.maintenanceType,
      requiresHumanReview: evaluation.requiresHumanReview,
      safetyAlert: evaluation.safetyAlert,
      recommendedAction: (snapshot.policy as Record<string, unknown> | undefined)?.recommendedAction ?? null,
      deterministicFlags: evaluation.deterministicPolicyFlags,
      warnings: evaluation.warnings,
      criticalUrgencyProbability: snapshot.criticalUrgencyProbability ?? null
    },
    providerAttempt: snapshot.providerAttempt,
    usage: snapshot.usage ?? null,
    fallback: { used: evaluation.manualFallback, reason: evaluation.fallbackReason },
    review: {
      status: evaluation.reviewStatus,
      reviewedAt: evaluation.reviewedAt,
      history: evaluation.decisionLog?.humanReviews.map((item) => ({
        id: item.id, reviewerUserId: item.reviewerUserId, outcome: item.outcome,
        confirmedMaintenanceType: item.confirmedMaintenanceType, rationale: item.rationale, createdAt: item.createdAt
      })) ?? []
    },
    integrity: { requestHash: evaluation.requestHash },
    latencyMs: evaluation.latencyMs,
    createdAt: evaluation.createdAt,
    limitations: ["Una clasificación tipada no certifica que una falla exista ni que el automóvil sea seguro para circular.", "Las alertas requieren valoración profesional y no emiten culpabilidad ni autorizan acciones físicas."]
  };
};

const allowedWorkshopRoles: UserRole[] = ["WORKSHOP_ADMIN", "MECHANIC", "SUPER_ADMIN"];

export class VehicleTriageService {
  constructor(
    private readonly provider: TypeSafeJevProvider = typeSafeJevProvider,
    private readonly policy = vehicleTriagePolicyService
  ) {}

  private async modelRegistry(provider: "TYPESAFE" | "LOCAL_RULES") {
    const definition = provider === "TYPESAFE" ? {
      provider: "TYPESAFE" as const,
      modelIdentifier: env.TYPESAFE_MODEL,
      version: "provider-version-not-disclosed",
      purpose: "Clasificar reportes automotrices y priorizar revisión humana autorizada.",
      limitations: "No es diagnóstico certificado. No confirma reparaciones ni seguridad, no atribuye fraude y no autoriza trabajo, circulación o transferencia.",
      permittedDataCategories: asJson(["minimized-automotive-report-text", "obd-codes", "reported-mileage", "vehicle-type"]),
      externalProcessing: true,
      status: AIModelRegistryStatus.PENDING_REVIEW
    } : {
      provider: "LOCAL_RULES" as const,
      modelIdentifier: "engrain-triage-rules-v1",
      version: "engrain-triage-rules-v1",
      purpose: "Detectar señales explícitas de riesgo y solicitar revisión humana sin proveedor externo.",
      limitations: "Reglas conservadoras, no diagnóstico; clasificación general pendiente de una persona cuando Jev no responde.",
      permittedDataCategories: asJson(["authorized-minimized-automotive-report"]),
      externalProcessing: false,
      status: AIModelRegistryStatus.ACTIVE
    };
    return prisma.aIModelRegistry.upsert({
      where: { provider_modelIdentifier_version: { provider: definition.provider, modelIdentifier: definition.modelIdentifier, version: definition.version } },
      create: { ...definition },
      update: {}
    });
  }

  private async resolveReportContext(input: TriageReportInput, actor: Actor) {
    const reportSource = reportSourceMap[input.origenReporte];
    if (reportSource === "SIMULATOR" && env.NODE_ENV === "production") throw new AppError(403, "SIMULATOR_DISABLED", "Simulated triage reports are not accepted in production.");
    if (reportSource === "OWNER" && actor.role !== "VEHICLE_OWNER" && actor.role !== "SUPER_ADMIN") throw new AppError(403, "FORBIDDEN", "Owner-declared triage reports require an owner role.");
    if (reportSource === "WORKSHOP" && !allowedWorkshopRoles.includes(actor.role)) throw new AppError(403, "FORBIDDEN", "Workshop triage reports require an authorized workshop role.");
    if (reportSource === "OBD2" && !input.vehicleId) throw new AppError(422, "VEHICLE_REQUIRED", "OBD2 triage reports must be linked to an authorized vehicle.");

    let vehicle: { id: string; isSimulated: boolean; registeredOrganizationId: string | null } | null = null;
    let organizationId: string | null = null;
    let workshopMembershipIds: string[] = [];
    if (reportSource === "WORKSHOP") {
      const memberships = await prisma.organizationMember.findMany({
        where: { userId: actor.id, status: "ACTIVE", organization: { type: "WORKSHOP", isActive: true } },
        select: { organizationId: true }
      });
      workshopMembershipIds = memberships.map((item) => item.organizationId);
      if (!workshopMembershipIds.length && actor.role !== "SUPER_ADMIN") throw new AppError(403, "FORBIDDEN", "An active workshop membership is required.");
      if (!input.vehicleId && !workshopMembershipIds.length) throw new AppError(422, "ORGANIZATION_REQUIRED", "A workshop without a linked vehicle must have an active organization context.");
    }

    if (input.vehicleId) {
      const access = await vehicleService.accessFor(input.vehicleId, actor);
      if (!mayServiceVehicle(access)) throw new AppError(403, "FORBIDDEN", "Service access is required to submit a vehicle triage report.");
      if (reportSource === "OWNER" && actor.role !== "SUPER_ADMIN" && access !== "OWNER") throw new AppError(403, "FORBIDDEN", "Owner-declared triage reports require current vehicle ownership.");
      vehicle = await prisma.vehicle.findUnique({ where: { id: input.vehicleId }, select: { id: true, isSimulated: true, registeredOrganizationId: true } });
      if (!vehicle) throw new AppError(404, "VEHICLE_NOT_FOUND", "The requested vehicle is not available.");
      organizationId = vehicle.registeredOrganizationId;

      if (reportSource === "WORKSHOP" && actor.role !== "SUPER_ADMIN") {
        const grant = await prisma.vehicleAccessGrant.findFirst({
          where: {
            vehicleId: vehicle.id,
            status: "ACTIVE",
            permission: { in: ["SERVICE", "MANAGE"] },
            OR: [
              { organizationId: { in: workshopMembershipIds } },
              { workshop: { organizationId: { in: workshopMembershipIds } } }
            ],
            AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }]
          },
          select: { organizationId: true, workshop: { select: { organizationId: true } } }
        });
        const authorizedOrgId = grant?.organizationId ?? grant?.workshop?.organizationId;
        if (!authorizedOrgId) throw new AppError(404, "VEHICLE_NOT_FOUND", "The requested vehicle is not available to this workshop.");
        organizationId = authorizedOrgId;
      }
    }

    if (input.workOrderId) {
      if (reportSource !== "WORKSHOP") throw new AppError(422, "WORK_ORDER_SOURCE_MISMATCH", "A work order may only accompany a workshop-origin report.");
      if (!vehicle) throw new AppError(422, "VEHICLE_REQUIRED", "A work order reference must be linked to an authorized vehicle.");
      const order = await prisma.workOrder.findFirst({ where: { id: input.workOrderId, vehicleId: vehicle.id }, select: { organizationId: true } });
      if (!order || (organizationId && order.organizationId !== organizationId)) throw new AppError(404, "WORK_ORDER_NOT_FOUND", "The work order is not available in this vehicle context.");
      if (reportSource === "WORKSHOP") organizationId = order.organizationId;
    }

    if (reportSource === "WORKSHOP" && !organizationId) {
      if (actor.role !== "SUPER_ADMIN" && workshopMembershipIds.length !== 1) throw new AppError(422, "ORGANIZATION_REQUIRED", "Link a vehicle or use a single active workshop organization.");
      organizationId = workshopMembershipIds[0] ?? null;
    }

    return { reportSource, organizationId, isSimulated: reportSource === "SIMULATOR" || vehicle?.isSimulated === true };
  }

  async evaluateReport(input: TriageReportInput, actor: Actor, requestId?: string) {
    const startedAt = Date.now();
    const context = await this.resolveReportContext(input, actor);
    const snapshot = reportSnapshot(input);
    const requestHash = hash(snapshot);
    const untrustedTexts = [input.descripcionProblema, ...input.sintomas, input.observacionesMecanico ?? ""];
    const injectionFlags = untrustedTexts.flatMap((text) => promptInjectionSignals(text));
    const safeInput: TriageProviderInput = {
      descripcionProblema: normalizeExternalText(input.descripcionProblema),
      ...(input.kilometrajeActual === undefined ? {} : { kilometrajeActual: input.kilometrajeActual }),
      tipoVehiculo: normalizeExternalText(input.tipoVehiculo),
      codigosOBD: input.codigosOBD.map((code) => code.toUpperCase()),
      sintomas: input.sintomas.map(normalizeExternalText),
      ...(input.observacionesMecanico === undefined ? {} : { observacionesMecanico: normalizeExternalText(input.observacionesMecanico) }),
      origenReporte: input.origenReporte
    };

    const typesafeModel = await this.modelRegistry("TYPESAFE");
    const rulesModel = await this.modelRegistry("LOCAL_RULES");
    let jev: JevTriageResult | null = null;
    let fallbackReason: string | null = null;
    let providerAttempt: { provider: string; status: string; reason?: string } = { provider: "TYPESAFE", status: "SKIPPED" };

    if (!env.TYPESAFE_ENABLED) fallbackReason = "DISABLED";
    else if (!this.provider.isConfigured()) fallbackReason = "MISSING_CREDENTIALS";
    else if (typesafeModel.status !== "ACTIVE") fallbackReason = "MODEL_NOT_APPROVED";
    else if (context.isSimulated) fallbackReason = "SIMULATED_INPUT";
    else if (injectionFlags.length) fallbackReason = "PROMPT_INJECTION_BLOCKED";

    if (!fallbackReason) {
      try {
        jev = await this.provider.evaluate(safeInput);
        providerAttempt = { provider: "TYPESAFE", status: "COMPLETED" };
      } catch (error) {
        fallbackReason = providerFailureCode(error);
        providerAttempt = { provider: "TYPESAFE", status: "FAILED", reason: fallbackReason };
      }
    } else {
      providerAttempt = { provider: "TYPESAFE", status: "SKIPPED", reason: fallbackReason };
    }

    const policy = this.policy.evaluate({
      descripcionProblema: input.descripcionProblema,
      sintomas: input.sintomas,
      codigosOBD: input.codigosOBD,
      observacionesMecanico: input.observacionesMecanico
    }, jev);
    const policyWarnings = [
      ...policy.warnings,
      ...(input.origenReporte === "OBD2" ? ["OBD2 es la procedencia declarada por el usuario; la API no confirma una conexión física al vehículo."] : []),
      ...(context.isSimulated ? ["Este resultado contiene datos de demostración y no representa un diagnóstico de un vehículo real."] : []),
      ...(fallbackReason ? ["Jev no produjo una clasificación utilizable; el caso permanece pendiente de revisión humana y no se considera seguro por defecto."] : [])
    ];
    const provider = jev ? "TYPESAFE" as const : "RULE_BASED" as const;
    const model = jev?.model ?? "engrain-triage-rules-v1";
    const modelVersion = jev?.modelVersion ?? "engrain-triage-rules-v1";
    const fallbackUsed = !jev;
    const rawUrgencyProbabilities = jev?.urgencyProbabilities ?? {};
    const effectiveMaintenanceType = policy.maintenanceType;
    const finalConfidence = jev?.maintenanceConfidence ?? null;
    const finalUrgencyScore = jev?.urgencyScore ?? null;
    const latencyMs = Date.now() - startedAt;
    const resultSnapshot = {
      jev: jev ? {
        maintenanceType: jev.maintenanceType,
        maintenanceConfidence: jev.maintenanceConfidence,
        maintenanceProbabilities: jev.maintenanceProbabilities,
        urgencyScore: jev.urgencyScore,
        urgencyConfidence: jev.urgencyConfidence,
        urgencyProbabilities: jev.urgencyProbabilities,
        roadSafetyRisk: jev.roadSafetyRisk,
        towingProbability: jev.towingProbability
      } : null,
      providerAttempt,
      policy: { ...policy, warnings: policyWarnings },
      criticalUrgencyProbability: policy.urgencyCriticalProbability,
      usage: jev?.usage ?? null
    };
    const logModel = providerAttempt.status === "FAILED" || providerAttempt.status === "COMPLETED" ? typesafeModel : rulesModel;
    const auditFlags = [...policy.flags, ...(fallbackReason ? [`FALLBACK_${fallbackReason}`] : []), ...(injectionFlags.length ? ["PROMPT_INJECTION_BLOCKED"] : [])];

    const evaluation = await prisma.$transaction(async (transaction) => {
      const decisionLog = await transaction.aIDecisionLog.create({
        data: {
          modelRegistryId: logModel.id,
          requestedByUserId: actor.id,
          organizationId: context.organizationId,
          vehicleId: input.vehicleId,
          type: "VEHICLE_TRIAGE",
          executionStatus: injectionFlags.length ? "BLOCKED" : providerAttempt.status === "FAILED" ? "FAILED" : "COMPLETED",
          inputHash: requestHash,
          outputHash: hash(resultSnapshot),
          outcomeCode: effectiveMaintenanceType,
          fallbackUsed,
          latencyMs,
          promptInjectionDetected: injectionFlags.length > 0,
          riskFlags: asJson(auditFlags)
        }
      });
      const row = await transaction.vehicleTriageEvaluation.create({
        data: {
          decisionLogId: decisionLog.id,
          vehicleId: input.vehicleId,
          userId: actor.id,
          organizationId: context.organizationId,
          workOrderId: input.workOrderId,
          reportSource: context.reportSource,
          isSimulated: context.isSimulated,
          inputSnapshot: asJson(snapshot),
          provider,
          model,
          modelVersion,
          maintenanceType: effectiveMaintenanceType,
          maintenanceConfidence: finalConfidence,
          urgencyScore: finalUrgencyScore,
          urgencyProbabilities: asJson(rawUrgencyProbabilities),
          roadSafetyRisk: jev?.roadSafetyRisk ?? null,
          towingProbability: jev?.towingProbability ?? null,
          requiresHumanReview: policy.requiresHumanReview,
          safetyAlert: policy.safetyAlert,
          manualFallback: fallbackUsed,
          fallbackReason,
          deterministicPolicyFlags: asJson(policy.flags),
          warnings: asJson(policyWarnings),
          requestHash,
          outputSnapshot: asJson(resultSnapshot),
          latencyMs
        }
      });
      await writeAudit({
        actorUserId: actor.id,
        organizationId: context.organizationId ?? undefined,
        vehicleId: input.vehicleId,
        action: "AI_ANALYSIS_REQUESTED",
        entityType: "VehicleTriageEvaluation",
        entityId: row.id,
        requestId,
        metadata: { provider, model, fallbackUsed, fallbackReason, safetyAlert: policy.safetyAlert, reportSource: context.reportSource, isSimulated: context.isSimulated }
      }, transaction);
      return row;
    });

    return this.get(evaluation.id, actor);
  }

  private async readableEvaluation(id: string, actor: Actor) {
    const evaluation = await prisma.vehicleTriageEvaluation.findUnique({
      where: { id },
      include: { decisionLog: { include: { humanReviews: { orderBy: { createdAt: "asc" } } } } }
    });
    if (!evaluation) throw new AppError(404, "TRIAGE_NOT_FOUND", "The requested triage evaluation is not available.");
    if (evaluation.vehicleId) await vehicleService.accessFor(evaluation.vehicleId, actor);
    else if (evaluation.organizationId && actor.role !== "SUPER_ADMIN") {
      const membership = await prisma.organizationMember.findFirst({ where: { organizationId: evaluation.organizationId, userId: actor.id, status: "ACTIVE" }, select: { id: true } });
      if (!membership) throw new AppError(404, "TRIAGE_NOT_FOUND", "The requested triage evaluation is not available.");
    } else if (actor.role !== "SUPER_ADMIN" && evaluation.userId !== actor.id) {
      throw new AppError(404, "TRIAGE_NOT_FOUND", "The requested triage evaluation is not available.");
    }
    return evaluation;
  }

  async get(id: string, actor: Actor) {
    return outputFor(await this.readableEvaluation(id, actor));
  }

  async review(id: string, input: TriageReviewInput, actor: Actor, requestId?: string) {
    if (!allowedWorkshopRoles.includes(actor.role)) throw new AppError(403, "FORBIDDEN", "Only an authorized workshop reviewer may review a vehicle triage.");
    const evaluation = await this.readableEvaluation(id, actor);
    let accessOrganizationId: string | null = null;
    if (evaluation.vehicleId) {
      const access = await vehicleService.accessFor(evaluation.vehicleId, actor);
      if (!mayServiceVehicle(access)) throw new AppError(403, "FORBIDDEN", "Service access is required to review this vehicle triage.");
    }
    if (actor.role !== "SUPER_ADMIN") {
      const memberships = await prisma.organizationMember.findMany({ where: { userId: actor.id, status: "ACTIVE", organization: { type: "WORKSHOP", isActive: true } }, select: { organizationId: true } });
      const organizationIds = memberships.map((membership) => membership.organizationId);
      if (!organizationIds.length || (evaluation.organizationId && !organizationIds.includes(evaluation.organizationId))) throw new AppError(404, "TRIAGE_NOT_FOUND", "The requested triage evaluation is not available.");
      if (evaluation.vehicleId) {
        const grant = await prisma.vehicleAccessGrant.findFirst({
          where: { vehicleId: evaluation.vehicleId, status: "ACTIVE", permission: { in: ["SERVICE", "MANAGE"] }, AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }], OR: [{ organizationId: { in: organizationIds } }, { workshop: { organizationId: { in: organizationIds } } }] },
          select: { organizationId: true, workshop: { select: { organizationId: true } } }
        });
        accessOrganizationId = grant?.organizationId ?? grant?.workshop?.organizationId ?? null;
        if (!accessOrganizationId) throw new AppError(404, "TRIAGE_NOT_FOUND", "The requested triage evaluation is not available to this workshop.");
      } else if (evaluation.organizationId) accessOrganizationId = evaluation.organizationId;
    }

    const statusMap: Record<TriageReviewInput["outcome"], "ACCEPTED" | "REJECTED" | "ESCALATED"> = {
      CONFIRMED: "ACCEPTED", CORRECTED: "REJECTED", ESCALATED: "ESCALATED"
    };
    const now = new Date();
    const updated = await prisma.$transaction(async (transaction) => {
      const review = await transaction.aIHumanReview.create({
        data: {
          decisionLogId: evaluation.decisionLogId!,
          reviewerUserId: actor.id,
          outcome: statusMap[input.outcome],
          confirmedMaintenanceType: input.confirmedMaintenanceType,
          rationale: input.rationale
        }
      });
      await transaction.vehicleTriageEvaluation.update({ where: { id }, data: { reviewStatus: "REVIEWED", reviewedAt: now } });
      await writeAudit({
        actorUserId: actor.id,
        organizationId: accessOrganizationId ?? evaluation.organizationId ?? undefined,
        vehicleId: evaluation.vehicleId ?? undefined,
        action: "GOVERNANCE_HUMAN_REVIEWED",
        entityType: "VehicleTriageEvaluation",
        entityId: evaluation.id,
        requestId,
        metadata: { outcome: input.outcome, confirmedMaintenanceType: input.confirmedMaintenanceType ?? null, reviewId: review.id }
      }, transaction);
      return review;
    });
    void updated;
    return this.get(id, actor);
  }

  /** Read-only projection for agents; re-checks resource authorization at execution time. */
  async listForVehicle(vehicleId: string, actor: Actor) {
    await vehicleService.accessFor(vehicleId, actor);
    const records = await prisma.vehicleTriageEvaluation.findMany({ where: { vehicleId }, orderBy: { createdAt: "desc" }, take: 20 });
    return records.map((record) => ({
      id: record.id, reportSource: record.reportSource, isSimulated: record.isSimulated,
      maintenanceType: record.maintenanceType, maintenanceConfidence: record.maintenanceConfidence,
      urgencyScore: record.urgencyScore, urgencyProbabilities: record.urgencyProbabilities,
      roadSafetyRisk: record.roadSafetyRisk, towingProbability: record.towingProbability,
      safetyAlert: record.safetyAlert, requiresHumanReview: record.requiresHumanReview,
      reviewStatus: record.reviewStatus, deterministicPolicyFlags: record.deterministicPolicyFlags,
      warnings: record.warnings, provider: record.provider, model: record.model,
      createdAt: record.createdAt.toISOString()
    }));
  }

  async listForWorkshopOrganization(actor: Actor, organizationId?: string) {
    if (!allowedWorkshopRoles.includes(actor.role)) throw new AppError(403, "FORBIDDEN", "The workshop assistant is not available for this role.");
    const memberships = actor.role === "SUPER_ADMIN" ? [] : await prisma.organizationMember.findMany({
      where: { userId: actor.id, status: "ACTIVE", organization: { type: "WORKSHOP", isActive: true } }, select: { organizationId: true }
    });
    let selectedOrganizationId = organizationId;
    if (!selectedOrganizationId) {
      if (actor.role === "SUPER_ADMIN") throw new AppError(422, "ORGANIZATION_REQUIRED", "Select a workshop organization before reading triage evaluations.");
      if (memberships.length !== 1) throw new AppError(422, "ORGANIZATION_REQUIRED", "Select one active workshop organization before reading triage evaluations.");
      selectedOrganizationId = memberships[0].organizationId;
    }
    if (actor.role !== "SUPER_ADMIN" && !memberships.some((membership) => membership.organizationId === selectedOrganizationId)) {
      throw new AppError(404, "ORGANIZATION_NOT_FOUND", "The workshop organization is not available.");
    }
    const organization = await prisma.organization.findFirst({ where: { id: selectedOrganizationId, type: "WORKSHOP", isActive: true }, select: { id: true } });
    if (!organization) throw new AppError(404, "ORGANIZATION_NOT_FOUND", "The workshop organization is not available.");
    const records = await prisma.vehicleTriageEvaluation.findMany({ where: { organizationId: organization.id }, orderBy: { createdAt: "desc" }, take: 50 });
    return records.map((record) => ({
      id: record.id, reportSource: record.reportSource, isSimulated: record.isSimulated,
      maintenanceType: record.maintenanceType, maintenanceConfidence: record.maintenanceConfidence,
      urgencyScore: record.urgencyScore, urgencyProbabilities: record.urgencyProbabilities,
      roadSafetyRisk: record.roadSafetyRisk, towingProbability: record.towingProbability,
      safetyAlert: record.safetyAlert, requiresHumanReview: record.requiresHumanReview,
      reviewStatus: record.reviewStatus, deterministicPolicyFlags: record.deterministicPolicyFlags,
      warnings: record.warnings, provider: record.provider, model: record.model,
      createdAt: record.createdAt.toISOString()
    }));
  }
}

export const vehicleTriageService = new VehicleTriageService();

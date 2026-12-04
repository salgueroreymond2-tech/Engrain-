import { APIError, APITimeoutError, AuthenticationError, RateLimitError } from "@typesafe-ai/sdk";
import { AIModelRegistryStatus, Prisma, type UserRole } from "../../generated/prisma/client";

import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAudit } from "../../shared/services/audit.service";
import { promptInjectionSignals } from "../rag/text-extraction.service";
import { mayServiceVehicle } from "../vehicles/vehicle-access.policy";
import { vehicleService } from "../vehicles/vehicle.service";
import { vehicleTriageAuditService } from "./vehicle-triage-audit.service";
import type { VehicleTriageAuditService } from "./vehicle-triage-audit.service";
import { guardTriagePrivacy, jevExecutionModeService, type JevExecutionChoice, type JevModeReason } from "./jev-execution-mode.service";
import { localDemoDecisionProvider } from "./local-demo-decision.provider";
import { typeSafeJevProvider, type TriageProviderInput, TypeSafeJevProvider } from "./type-safe-jev.provider";
import { vehicleTriagePolicyService } from "./vehicle-triage-policy.service";
import type { TriageReportInput, TriageReviewInput } from "./vehicle-triage.schemas";
import type { VehicleDecisionResult } from "./vehicle-decision-provider";

type Actor = { id: string; role: UserRole };
type ReportSource = "OWNER" | "WORKSHOP" | "OBD2" | "SIMULATOR";
type SafeProviderFailure = Extract<JevModeReason, "JEV_TIMEOUT" | "JEV_RATE_LIMITED" | "JEV_INVALID_CREDENTIALS" | "JEV_PROVIDER_ERROR" | "JEV_INVALID_RESPONSE" | "JEV_NETWORK_ERROR">;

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

export const providerFailureCode = (error: unknown): SafeProviderFailure => {
  if (error instanceof APITimeoutError) return "JEV_TIMEOUT";
  if (error instanceof RateLimitError) return "JEV_RATE_LIMITED";
  if (error instanceof AuthenticationError || (error instanceof APIError && (error.status === 401 || error.status === 403))) return "JEV_INVALID_CREDENTIALS";
  if (error instanceof APIError) return "JEV_PROVIDER_ERROR";
  if (error instanceof Error && error.message === "JEV_INVALID_RESPONSE") return "JEV_INVALID_RESPONSE";
  return "JEV_NETWORK_ERROR";
};

const publicModeReason = (reason: string): string => ({
  EXPLICIT_DEMO_MODE: "explicit_demo_mode",
  EXPLICIT_REAL_MODE: "explicit_real_mode",
  REAL_PROVIDER_READY: "provider_ready",
  MISSING_CREDENTIALS: "missing_credentials",
  PROVIDER_DISABLED: "provider_disabled",
  MODEL_NOT_APPROVED: "model_not_approved",
  PROVIDER_NOT_SUPPORTED: "provider_not_supported",
  SIMULATED_INPUT: "simulated_input",
  PROMPT_INJECTION_BLOCKED: "prompt_injection_blocked",
  PRIVACY_GUARD_BLOCKED: "privacy_guard_blocked",
  JEV_TIMEOUT: "timeout",
  JEV_RATE_LIMITED: "rate_limited",
  JEV_INVALID_CREDENTIALS: "invalid_credentials",
  JEV_PROVIDER_ERROR: "provider_error",
  JEV_INVALID_RESPONSE: "invalid_response",
  JEV_NETWORK_ERROR: "network_error",
} as Record<string, string>)[reason] ?? "provider_unavailable";

const publicMaintenanceType: Record<string, string> = {
  PREVENTIVE: "preventivo",
  CORRECTIVE_MINOR: "correctivo_menor",
  CORRECTIVE_CRITICAL: "correctivo_critico",
  WARRANTY_INSPECTION: "garantia_inspeccion",
  INSUFFICIENT_INFORMATION: "informacion_insuficiente"
};

const outputFor = (evaluation: {
  id: string;
  vehicleId: string | null;
  organizationId: string | null;
  reportSource: ReportSource;
  isSimulated: boolean;
  executionMode: "REAL" | "DEMO" | "UNAVAILABLE";
  modeReason: string;
  inputSnapshot: Prisma.JsonValue;
  provider: "TYPESAFE" | "RULE_BASED" | "UNAVAILABLE";
  model: string | null;
  modelVersion: string | null;
  maintenanceType: string;
  maintenanceConfidence: number | null;
  maintenanceProbabilities: Prisma.JsonValue | null;
  urgencyScore: number | null;
  urgencyConfidence: number | null;
  urgencyProbabilities: Prisma.JsonValue | null;
  roadSafetyRisk: number | null;
  towingProbability: number | null;
  uncertaintyReason: string | null;
  demoRuleId: string | null;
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
  const normalized = (snapshot.decisionResult ?? snapshot.jev) as Record<string, unknown> | null | undefined;
  const executionProvider = evaluation.provider === "TYPESAFE" ? "typesafe" : evaluation.provider === "RULE_BASED" ? "local-rules" : null;
  const executionMode = evaluation.executionMode.toLocaleLowerCase();
  const savedUrgencyScore = typeof normalized?.urgencyScore === "number" ? normalized.urgencyScore : null;
  const urgencyClass = normalized?.urgencyClass ?? (savedUrgencyScore === null ? null : savedUrgencyScore < 0.5 ? "baja_programable" : savedUrgencyScore < 1.5 ? "media_requiere_revision" : savedUrgencyScore < 2.5 ? "alta_revision_prioritaria" : "critica_no_circular");
  return {
    id: evaluation.id,
    vehicleId: evaluation.vehicleId,
    organizationId: evaluation.organizationId,
    report: { ...(evaluation.inputSnapshot as Record<string, unknown>), reportSource: evaluation.reportSource, isSimulated: evaluation.isSimulated },
    execution: {
      mode: executionMode,
      provider: executionProvider,
      model: evaluation.executionMode === "REAL" ? evaluation.model : null,
      modeReason: publicModeReason(evaluation.modeReason),
      fallbackSuppressed: snapshot.fallbackSuppressed === true,
      isSimulated: evaluation.executionMode === "DEMO" || evaluation.isSimulated,
      status: evaluation.executionMode === "REAL" ? "COMPLETED" : evaluation.executionMode === "DEMO" ? "SIMULATED" : "NOT_EXECUTED"
    },
    evaluation: {
      tipoMantenimiento: publicMaintenanceType[evaluation.maintenanceType] ?? "informacion_insuficiente",
      maintenanceConfidence: evaluation.maintenanceConfidence,
      maintenanceProbabilities: evaluation.maintenanceProbabilities,
      nivelUrgencia: urgencyClass,
      urgencyScore: evaluation.urgencyScore,
      urgencyConfidence: evaluation.urgencyConfidence,
      urgencyProbabilities: evaluation.urgencyProbabilities,
      riesgoSeguridadVial: evaluation.roadSafetyRisk,
      requiereGrua: evaluation.towingProbability,
      uncertaintyReason: evaluation.uncertaintyReason,
      demoRuleId: evaluation.demoRuleId
    },
    policies: {
      requiereRevisionAsesor: evaluation.requiresHumanReview,
      alertaSeguridadVial: evaluation.safetyAlert,
      fallbackManual: evaluation.executionMode !== "REAL",
      flags: evaluation.deterministicPolicyFlags,
      warnings: evaluation.warnings,
      recommendedAction: (snapshot.policy as Record<string, unknown> | undefined)?.recommendedAction ?? null
    },
    audit: { evaluationId: evaluation.id, timestamp: evaluation.createdAt.toISOString(), requestHash: evaluation.requestHash },
    classification: {
      provider: evaluation.provider,
      model: evaluation.model ?? (evaluation.provider === "RULE_BASED" ? "engrain-triage-rules-v1" : null),
      modelVersion: evaluation.modelVersion,
      maintenanceType: normalized?.maintenanceType ?? null,
      maintenanceConfidence: evaluation.maintenanceConfidence,
      jev: evaluation.provider === "TYPESAFE" ? normalized ?? null : null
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
    private readonly policy = vehicleTriagePolicyService,
    private readonly modeService = jevExecutionModeService,
    private readonly demoProvider = localDemoDecisionProvider,
    private readonly auditService: VehicleTriageAuditService = vehicleTriageAuditService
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
    const requestHash = this.auditService.hashRequest(snapshot);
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
    let execution: JevExecutionChoice = this.modeService.choose({
      apiKeyConfigured: this.provider.isConfigured(),
      modelApproved: typesafeModel.status === AIModelRegistryStatus.ACTIVE,
      providerEnabled: env.TYPESAFE_ENABLED,
      providerSupported: env.JEV_PROVIDER === "typesafe",
      isSimulated: context.isSimulated,
      promptInjectionDetected: injectionFlags.length > 0
    });
    // The report contains arbitrary user text and regex redaction cannot prove
    // that names or secrets were removed. Respect configured fallback policy.
    execution = guardTriagePrivacy(execution, this.modeService);
    let providerResult: VehicleDecisionResult | null = null;
    let providerAttempt: { provider: string; status: string; reason?: string } = {
      provider: env.JEV_PROVIDER,
      status: "SKIPPED",
      reason: execution.modeReason
    };

    if (execution.useRealProvider) {
      try {
        providerResult = await this.provider.evaluate(safeInput);
        this.modeService.recordConnection(true);
        providerAttempt = { provider: "typesafe", status: "COMPLETED" };
      } catch (error) {
        const failure = providerFailureCode(error);
        this.modeService.recordConnection(false, failure);
        providerAttempt = { provider: "typesafe", status: "FAILED", reason: failure };
        execution = this.modeService.afterProviderFailure(failure);
      }
    }

    if (execution.useDemoProvider) {
      providerResult = await this.demoProvider.evaluate(safeInput);
      if (providerAttempt.status !== "FAILED") {
        providerAttempt = { provider: "typesafe", status: "SKIPPED", reason: execution.modeReason };
      }
    }

    const fallbackReason = execution.mode === "DEMO" ? execution.modeReason : null;

    const policy = this.policy.evaluate({
      descripcionProblema: input.descripcionProblema,
      sintomas: input.sintomas,
      codigosOBD: input.codigosOBD,
      observacionesMecanico: input.observacionesMecanico
    }, providerResult);
    const policyWarnings = [
      ...policy.warnings,
      ...(input.origenReporte === "OBD2" ? ["OBD2 es la procedencia declarada por el usuario; la API no confirma una conexión física al vehículo."] : []),
      ...(context.isSimulated ? ["Este resultado contiene datos de demostración y no representa un diagnóstico de un vehículo real."] : []),
      ...(execution.mode === "DEMO" ? ["MODO DEMOSTRACIÓN — CLASIFICACIÓN REALIZADA MEDIANTE REGLAS LOCALES. Jev no respondió a esta solicitud."] : []),
      ...(execution.mode === "UNAVAILABLE" ? ["Jev no está disponible y no se ejecutó el motor demo; el caso queda pendiente de revisión manual."] : [])
    ];
    const provider = providerResult?.provider ?? "UNAVAILABLE" as const;
    const model = providerResult?.model ?? null;
    const modelVersion = providerResult?.modelVersion ?? null;
    // UNAVAILABLE means no provider returned a decision and no local rule ran.
    const fallbackUsed = execution.mode === "DEMO";
    const effectiveMaintenanceType = policy.maintenanceType;
    const finalConfidence = providerResult?.maintenanceConfidence ?? null;
    const finalUrgencyScore = providerResult?.urgencyScore ?? null;
    const latencyMs = Date.now() - startedAt;
    const resultSnapshot = {
      decisionResult: providerResult,
      providerAttempt,
      fallbackSuppressed: execution.fallbackSuppressed === true,
      policy: { ...policy, warnings: policyWarnings },
      criticalUrgencyProbability: policy.urgencyCriticalProbability,
      usage: providerResult?.usage ?? null
    };
    const logModel = execution.mode === "REAL" || providerAttempt.status === "FAILED" ? typesafeModel : rulesModel;
    const auditFlags = [...policy.flags, ...(fallbackReason ? [`FALLBACK_${fallbackReason}`] : []), ...(injectionFlags.length ? ["PROMPT_INJECTION_BLOCKED"] : [])];

    const evaluation = await prisma.$transaction(async (transaction) => {
      const decisionLog = await transaction.aIDecisionLog.create({
        data: {
          modelRegistryId: logModel.id,
          requestedByUserId: actor.id,
          organizationId: context.organizationId,
          vehicleId: input.vehicleId,
          type: "VEHICLE_TRIAGE",
          executionStatus: injectionFlags.length || execution.mode === "UNAVAILABLE" ? "BLOCKED" : providerAttempt.status === "FAILED" ? "FAILED" : "COMPLETED",
          inputHash: requestHash,
          outputHash: this.auditService.hashResult(resultSnapshot),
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
          executionMode: execution.mode,
          modeReason: execution.modeReason,
          inputSnapshot: asJson(snapshot),
          provider,
          model,
          modelVersion,
          maintenanceType: effectiveMaintenanceType,
          maintenanceConfidence: finalConfidence,
          // Omit absent JSON values so PostgreSQL stores SQL NULL. The runtime Prisma client
          // is generated separately, so DbNull sentinels from @prisma/client are not portable.
          maintenanceProbabilities: providerResult?.maintenanceProbabilities ? asJson(providerResult.maintenanceProbabilities) : undefined,
          urgencyScore: finalUrgencyScore,
          urgencyConfidence: providerResult?.urgencyConfidence ?? null,
          urgencyProbabilities: providerResult?.urgencyProbabilities ? asJson(providerResult.urgencyProbabilities) : undefined,
          roadSafetyRisk: providerResult?.roadSafetyRisk ?? null,
          towingProbability: providerResult?.towingProbability ?? null,
          uncertaintyReason: providerResult?.uncertaintyReason ?? null,
          demoRuleId: providerResult?.demoRuleId ?? null,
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
      await this.auditService.recordEvaluation({
        actorUserId: actor.id,
        organizationId: context.organizationId,
        vehicleId: input.vehicleId,
        entityId: row.id,
        requestId,
        provider,
        model,
        mode: execution.mode,
        modeReason: execution.modeReason,
        fallbackUsed,
        safetyAlert: policy.safetyAlert,
        reportSource: context.reportSource,
        inputIsSimulated: context.isSimulated,
        transaction
      });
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

  async getExecutionStatus() {
    const model = await prisma.aIModelRegistry.findUnique({
      where: {
        provider_modelIdentifier_version: {
          provider: "TYPESAFE",
          modelIdentifier: env.TYPESAFE_MODEL,
          version: "provider-version-not-disclosed"
        }
      },
      select: { status: true }
    });
    return this.modeService.status({
      modelApprovalStatus: model?.status ?? AIModelRegistryStatus.PENDING_REVIEW,
      apiKeyConfigured: Boolean(env.TYPESAFE_API_KEY)
    });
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
      id: record.id, reportSource: record.reportSource, reportIsSimulated: record.isSimulated,
      executionMode: record.executionMode, isSimulated: record.executionMode === "DEMO" || record.isSimulated,
      modeReason: publicModeReason(record.modeReason),
      maintenanceType: record.maintenanceType, maintenanceConfidence: record.maintenanceConfidence,
      maintenanceProbabilities: record.maintenanceProbabilities,
      urgencyScore: record.urgencyScore, urgencyProbabilities: record.urgencyProbabilities,
      urgencyConfidence: record.urgencyConfidence,
      roadSafetyRisk: record.roadSafetyRisk, towingProbability: record.towingProbability,
      uncertaintyReason: record.uncertaintyReason, demoRuleId: record.demoRuleId,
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
      id: record.id, reportSource: record.reportSource, reportIsSimulated: record.isSimulated,
      executionMode: record.executionMode, isSimulated: record.executionMode === "DEMO" || record.isSimulated,
      modeReason: publicModeReason(record.modeReason),
      maintenanceType: record.maintenanceType, maintenanceConfidence: record.maintenanceConfidence,
      maintenanceProbabilities: record.maintenanceProbabilities,
      urgencyScore: record.urgencyScore, urgencyProbabilities: record.urgencyProbabilities,
      urgencyConfidence: record.urgencyConfidence,
      roadSafetyRisk: record.roadSafetyRisk, towingProbability: record.towingProbability,
      uncertaintyReason: record.uncertaintyReason, demoRuleId: record.demoRuleId,
      safetyAlert: record.safetyAlert, requiresHumanReview: record.requiresHumanReview,
      reviewStatus: record.reviewStatus, deterministicPolicyFlags: record.deterministicPolicyFlags,
      warnings: record.warnings, provider: record.provider, model: record.model,
      createdAt: record.createdAt.toISOString()
    }));
  }
}

export const vehicleTriageService = new VehicleTriageService();

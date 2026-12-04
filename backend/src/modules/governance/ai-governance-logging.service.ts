import { createHash } from "node:crypto";
import type { AIDecisionLogType, AIProviderType, DecisionRecord } from "../../generated/prisma/client";

import { prisma } from "../../lib/prisma";
import { governanceBootstrapService } from "./governance-bootstrap.service";

const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

const modelForDecision = (record: DecisionRecord): { provider: AIProviderType; modelIdentifier: string; version: string; externalProcessing: boolean } =>
  record.provider === "CLEF"
    ? { provider: "CLOUDFLARE_WORKERS_AI", modelIdentifier: record.model, version: "provider-version-not-disclosed", externalProcessing: true }
    : { provider: "LOCAL_RULES", modelIdentifier: record.model, version: record.model, externalProcessing: false };

export class AIGovernanceLoggingService {
  async recordVehicleDecision(input: { record: DecisionRecord; promptInjectionSignals: string[] }) {
    const model = modelForDecision(input.record);
    const registry = await governanceBootstrapService.ensureModel({
      ...model,
      purpose: "Clasificar incidencias automotrices para revisión humana autorizada.",
      limitations: "No certifica condición ni reparación, no atribuye fraude y no autoriza transferencias.",
      permittedDataCategories: ["authorized-technical-decision-context"],
      status: model.externalProcessing ? "PENDING_REVIEW" : "ACTIVE"
    });
    return prisma.aIDecisionLog.upsert({
      where: { decisionRecordId: input.record.id },
      update: {},
      create: {
        modelRegistryId: registry.id,
        decisionRecordId: input.record.id,
        requestedByUserId: input.record.requestedByUserId,
        organizationId: input.record.organizationId,
        vehicleId: input.record.vehicleId,
        type: "VEHICLE_DECISION",
        executionStatus: input.promptInjectionSignals.length ? "BLOCKED" : "COMPLETED",
        inputHash: input.record.inputHash,
        outputHash: digest({ category: input.record.category, priority: input.record.priority, department: input.record.responsibleDepartment, action: input.record.recommendedAction }),
        outcomeCode: input.record.category,
        promptInjectionDetected: input.promptInjectionSignals.length > 0,
        fallbackUsed: input.record.fallbackUsed,
        latencyMs: input.record.latencyMs,
        riskFlags: input.promptInjectionSignals.length ? input.promptInjectionSignals : undefined
      }
    });
  }

  async recordRagResponse(input: {
    aiQueryLogId: string;
    requestedByUserId: string;
    organizationId?: string;
    vehicleId?: string;
    provider: "DEEPSEEK" | "LOCAL_EVIDENCE";
    model?: string;
    inputHash: string;
    answer: string;
    evidenceSufficient: boolean;
    filteredChunkCount: number;
    fallbackUsed: boolean;
    latencyMs?: number;
    promptInjectionSignals: string[];
  }) {
    const isExternal = input.provider === "DEEPSEEK";
    const modelIdentifier = input.model ?? "engrain-local-evidence-v1";
    const publishedDeepSeekVersions: Record<string, string> = {
      "deepseek-flash": "DeepSeek-V4.1-Flash-1017",
      "deepseek-v4-pro": "DeepSeek-V4-Pro-0813"
    };
    const version = isExternal ? publishedDeepSeekVersions[modelIdentifier] ?? "provider-version-not-disclosed" : modelIdentifier;
    const registry = await governanceBootstrapService.ensureModel({
      provider: isExternal ? "DEEPSEEK" : "LOCAL_EVIDENCE",
      modelIdentifier,
      version,
      purpose: "Responder sobre evidencia automotriz autorizada con citas.",
      limitations: "No modifica registros ni afirma hechos sin evidencia; el proveedor externo sólo recibe extractos autorizados y filtrados.",
      permittedDataCategories: isExternal ? ["authorized-filtered-text-excerpts"] : ["authorized-technical-excerpts", "citation-metadata"],
      externalProcessing: isExternal,
      status: isExternal ? "PENDING_REVIEW" : "ACTIVE"
    });
    const flags = [...input.promptInjectionSignals, ...(input.filteredChunkCount ? ["UNTRUSTED_SOURCE_FILTERED"] : [])];
    return prisma.aIDecisionLog.upsert({
      where: { aiQueryLogId: input.aiQueryLogId },
      update: {},
      create: {
        modelRegistryId: registry.id,
        aiQueryLogId: input.aiQueryLogId,
        requestedByUserId: input.requestedByUserId,
        organizationId: input.organizationId,
        vehicleId: input.vehicleId,
        type: "RAG_RESPONSE" as AIDecisionLogType,
        executionStatus: input.promptInjectionSignals.length ? "BLOCKED" : "COMPLETED",
        inputHash: input.inputHash,
        outputHash: digest(input.answer),
        outcomeCode: input.evidenceSufficient ? "EVIDENCE_AVAILABLE" : "INSUFFICIENT_EVIDENCE",
        promptInjectionDetected: flags.length > 0,
        fallbackUsed: input.fallbackUsed,
        latencyMs: input.latencyMs,
        riskFlags: flags.length ? flags : undefined
      }
    });
  }
}

export const aiGovernanceLoggingService = new AIGovernanceLoggingService();

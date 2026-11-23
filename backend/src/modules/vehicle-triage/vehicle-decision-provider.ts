import { z } from "zod";

import type { TriageProviderInput } from "./type-safe-jev.provider";

export const maintenanceClasses = [
  "preventivo",
  "correctivo_menor",
  "correctivo_critico",
  "garantia_inspeccion",
  "informacion_insuficiente"
] as const;

export const urgencyClasses = [
  "baja_programable",
  "media_requiere_revision",
  "alta_revision_prioritaria",
  "critica_no_circular"
] as const;

const probabilityDistributionSchema = z.record(z.string(), z.number().min(0).max(1));

export const vehicleDecisionResultSchema = z.object({
  provider: z.enum(["TYPESAFE", "RULE_BASED"]),
  model: z.string().min(1).nullable(),
  modelVersion: z.string().min(1).nullable(),
  maintenanceType: z.enum(maintenanceClasses),
  maintenanceConfidence: z.number().min(0).max(1).nullable(),
  maintenanceProbabilities: probabilityDistributionSchema.nullable(),
  urgencyClass: z.enum(urgencyClasses),
  urgencyScore: z.number().min(0).max(3).nullable(),
  urgencyConfidence: z.number().min(0).max(1).nullable(),
  urgencyProbabilities: probabilityDistributionSchema.nullable(),
  roadSafetyRisk: z.number().min(0).max(1).nullable(),
  towingProbability: z.number().min(0).max(1).nullable(),
  usage: z.object({ inputTokens: z.number().int().nonnegative().nullable(), outputTokens: z.number().int().nonnegative().nullable() }).nullable(),
  uncertaintyReason: z.string().max(240).nullable(),
  demoRuleId: z.string().max(80).nullable()
});

export type VehicleDecisionResult = z.infer<typeof vehicleDecisionResultSchema>;

/** Shared provider boundary: the caller receives one validated business shape for real and local decisions. */
export interface VehicleDecisionProvider {
  readonly provider: VehicleDecisionResult["provider"];
  evaluate(input: TriageProviderInput): Promise<VehicleDecisionResult>;
}

export const urgencyClassForScore = (score: number): VehicleDecisionResult["urgencyClass"] => {
  if (score < 0.5) return "baja_programable";
  if (score < 1.5) return "media_requiere_revision";
  if (score < 2.5) return "alta_revision_prioritaria";
  return "critica_no_circular";
};

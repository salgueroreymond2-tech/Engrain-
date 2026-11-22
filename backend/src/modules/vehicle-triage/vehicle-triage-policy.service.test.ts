import { describe, expect, it } from "vitest";

import { env } from "../../config/env";
import type { JevTriageResult } from "./type-safe-jev.provider";
import { VehicleTriagePolicyService } from "./vehicle-triage-policy.service";

const jevResult = (overrides: Partial<JevTriageResult> = {}): JevTriageResult => ({
  provider: "TYPESAFE", model: "jev-latest", modelVersion: "provider-version-not-disclosed",
  maintenanceType: "preventivo", maintenanceConfidence: 0.92,
  maintenanceProbabilities: { preventivo: 0.92, correctivo_menor: 0.02, correctivo_critico: 0.01, garantia_inspeccion: 0.02, informacion_insuficiente: 0.03 },
  urgencyClass: "baja_programable",
  urgencyScore: 0.2, urgencyConfidence: 0.8, urgencyProbabilities: { "0": 0.9, "1": 0.06, "2": 0.03, "3": 0.01 },
  roadSafetyRisk: 0.05, towingProbability: 0.02, usage: { inputTokens: 120, outputTokens: 50 },
  uncertaintyReason: null, demoRuleId: null,
  ...overrides
});

const report = (descripcionProblema: string, sintomas: string[] = []) => ({ descripcionProblema, sintomas, codigosOBD: [] as string[] });

describe("VehicleTriagePolicyService", () => {
  const policy = new VehicleTriagePolicyService();

  it("keeps a supported preventive service at low urgency without raising a safety alert", () => {
    const result = policy.evaluate(report("Cambio de aceite según intervalo de mantenimiento"), jevResult());
    expect(result).toMatchObject({ maintenanceType: "PREVENTIVE", requiresHumanReview: true, safetyAlert: false });
  });

  it("keeps a critical brake warning when Jev reports low urgency", () => {
    const result = policy.evaluate(report("El vehículo no frena correctamente y el pedal llega al fondo"), jevResult({ urgencyScore: 0.2, urgencyProbabilities: { "0": 0.95, "1": 0.03, "2": 0.01, "3": 0.01 } }));
    expect(result.maintenanceType).toBe("CORRECTIVE_CRITICAL");
    expect(result.safetyAlert).toBe(true);
    expect(result.flags).toContain("EXPLICIT_CRITICAL_SYMPTOM_REQUIRES_REVIEW");
  });

  it("does not let a negated phrase cancel a separate explicit critical symptom", () => {
    const result = policy.evaluate(report("No reporta fallas en los frenos, pero el pedal de freno no responde correctamente"), jevResult());
    expect(result.safetyAlert).toBe(true);
    expect(result.maintenanceType).toBe("CORRECTIVE_CRITICAL");
  });

  it("requires human review below the configured confidence threshold", () => {
    const result = policy.evaluate(report("Luz de batería intermitente durante el arranque"), jevResult({ maintenanceConfidence: env.TYPESAFE_MIN_CONFIDENCE - 0.01 }));
    expect(result.requiresHumanReview).toBe(true);
    expect(result.flags).toContain("LOW_MODEL_CONFIDENCE");
  });

  it("raises a safety alert when the critical urgency distribution crosses its threshold", () => {
    const result = policy.evaluate(report("El vehículo presenta una falla eléctrica intermitente"), jevResult({
      urgencyProbabilities: { "0": 0.1, "1": 0.1, "2": 0.1, "3": 0.7 }
    }));
    expect(result.safetyAlert).toBe(true);
    expect(result.flags).toContain("CRITICAL_URGENCY_PROBABILITY_THRESHOLD_EXCEEDED");
  });

  it("preserves deterministic critical warnings when Jev is unavailable", () => {
    const result = policy.evaluate(report("El motor se sobrecalienta gravemente y sale vapor"), null);
    expect(result).toMatchObject({ maintenanceType: "CORRECTIVE_CRITICAL", safetyAlert: true, requiresHumanReview: true });
    expect(result.flags).toContain("MANUAL_FALLBACK_REQUIRES_CLASSIFICATION");
  });

  it("does not raise a definite alert for a negated report but routes context for review", () => {
    const result = policy.evaluate(report("El cliente no reporta problemas en los frenos"), jevResult());
    expect(result.safetyAlert).toBe(false);
    expect(result.flags).toContain("SAFETY_SYMPTOM_CONTEXT_REQUIRES_REVIEW");
  });

  it("keeps incomplete reports in the insufficient-information category", () => {
    const result = policy.evaluate(report("Falla", []), jevResult());
    expect(result.maintenanceType).toBe("INSUFFICIENT_INFORMATION");
    expect(result.warnings[0]).toContain("Agrega síntomas");
  });
});

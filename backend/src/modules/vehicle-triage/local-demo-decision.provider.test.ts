import { describe, expect, it } from "vitest";

import { LocalDemoDecisionProvider } from "./local-demo-decision.provider";

const report = (descripcionProblema: string) => ({
  descripcionProblema,
  tipoVehiculo: "automóvil",
  codigosOBD: [],
  sintomas: [],
  origenReporte: "PROPIETARIO"
});

describe("LocalDemoDecisionProvider", () => {
  const provider = new LocalDemoDecisionProvider();

  it.each([
    ["Necesito cambio de aceite y filtros", "preventivo", "scheduled-maintenance-v1"],
    ["Tengo un problema con las luces interiores", "correctivo_menor", "minor-accessory-issue-v1"],
    ["Necesito revisar una garantía", "garantia_inspeccion", "warranty-request-v1"],
    ["El pedal de freno no responde correctamente", "correctivo_critico", "explicit-critical-symptom-v1"],
    ["El vehículo muestra señales graves de sobrecalentamiento", "correctivo_critico", "explicit-critical-symptom-v1"],
    ["El carro está raro", "informacion_insuficiente", "insufficient-report-v1"]
  ] as const)("classifies %s with a deterministic rule", async (description, maintenanceType, demoRuleId) => {
    const result = await provider.evaluate(report(description));
    expect(result).toMatchObject({ provider: "RULE_BASED", model: null, maintenanceType, demoRuleId });
    expect(result.maintenanceConfidence).toBeNull();
    expect(result.maintenanceProbabilities).toBeNull();
    expect(result.urgencyScore).toBeNull();
    expect(result.urgencyProbabilities).toBeNull();
    expect(result.roadSafetyRisk).toBeNull();
    expect(result.towingProbability).toBeNull();
  });

  it("keeps a negated safety report uncertain instead of declaring a failure", async () => {
    const result = await provider.evaluate(report("El propietario no reporta problemas con los frenos"));
    expect(result.maintenanceType).toBe("informacion_insuficiente");
    expect(result.demoRuleId).toBe("ambiguous-safety-context-v1");
    expect(result.uncertaintyReason).toBeTruthy();
  });
});

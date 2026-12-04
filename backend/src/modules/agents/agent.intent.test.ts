import { describe, expect, it } from "vitest";

import { chooseModelTier, selectAgent } from "./agent.intent";

describe("agent intent selection", () => {
  it.each([
    ["¿Qué significa el código P0420 del escáner?", "VEHICLE_OWNER", "vehicle-diagnostic"],
    ["¿Cuándo toca el próximo cambio de aceite?", "VEHICLE_OWNER", "maintenance"],
    ["Revisa el historial de kilometraje y evidencias", "VEHICLE_OWNER", "vehicle-history"],
    ["¿Qué información de marchamo está disponible?", "VEHICLE_OWNER", "vehicle-research"],
    ["Resume las órdenes atrasadas del taller", "WORKSHOP_ADMIN", "workshop-assistant"],
    ["¿Qué debo comprobar antes de comprar este usado?", "VEHICLE_OWNER", "vehicle-purchase-advisor"]
  ] as const)("routes '%s' to the expected specialist", (question, role, expected) => {
    expect(selectAgent(question, role, true)).toBe(expected);
  });

  it.each([
    ["Consulta el conocimiento vehicular autorizado", "VEHICLE_OWNER", "vehicle-knowledge-assistant"],
    ["Revisa las evidencias de servicio del auto", "VEHICLE_OWNER", "evidence-reviewer"],
    ["Prepara un resumen del pasaporte digital", "VEHICLE_OWNER", "digital-passport-assistant"]
  ] as const)("routes '%s' to the expected specialist", (question, role, expected) => {
    expect(selectAgent(question, role, true)).toBe(expected);
  });

  it("uses the advanced model only for complex or purchase questions", () => {
    expect(chooseModelTier("¿Cuál es el último diagnóstico?", "vehicle-diagnostic")).toBe("STANDARD");
    expect(chooseModelTier("Evalúa integralmente la compra y sus riesgos", "vehicle-purchase-advisor")).toBe("ADVANCED");
    expect(chooseModelTier("Compara historial y mantenimiento", "vehicle-history")).toBe("ADVANCED");
  });
});

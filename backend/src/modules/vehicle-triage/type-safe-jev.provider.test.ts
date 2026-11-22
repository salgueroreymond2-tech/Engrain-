import { describe, expect, it, vi } from "vitest";

import type { TypeSafeClientLike } from "./type-safe-jev.provider";
import { TypeSafeJevProvider } from "./type-safe-jev.provider";

const response = {
  model: "jev-latest",
  answers: {
    tipoMantenimiento: { type: "choice", choice: "preventivo", confidence: 0.91, probabilities: { preventivo: 0.91, correctivo_menor: 0.04, correctivo_critico: 0.01, garantia_inspeccion: 0.02, informacion_insuficiente: 0.02 } },
    nivelUrgencia: { type: "score", score: 0.6, confidence: 0.73, probabilities: { "0": 0.72, "1": 0.2, "2": 0.06, "3": 0.02 } },
    riesgoSeguridadVial: { type: "noul", noul: 0.03 },
    requiereGrua: { type: "noul", noul: 0.01 }
  },
  usage: { input_tokens: 115, output_tokens: 49 }
};

describe("TypeSafeJevProvider", () => {
  it("sends one typed System One request and preserves fractional scores and distributions", async () => {
    const systemOne = vi.fn().mockResolvedValue({
      ...response,
      answers: { ...response.answers, nivelUrgencia: { ...response.answers.nivelUrgencia, score: 1.45, probabilities: { "0": 0.2, "1": 0.55, "2": 0.2, "3": 0.05 } } }
    });
    const provider = new TypeSafeJevProvider({ client: { systemOne } as unknown as TypeSafeClientLike });

    const result = await provider.evaluate({
      descripcionProblema: "Cambio de aceite programado",
      tipoVehiculo: "automóvil",
      codigosOBD: [], sintomas: [], origenReporte: "PROPIETARIO"
    });

    expect(systemOne).toHaveBeenCalledTimes(1);
    const [request, options] = systemOne.mock.calls[0] as [Record<string, unknown>, Record<string, unknown>];
    expect(Object.keys(request.questions as object)).toEqual(["tipoMantenimiento", "nivelUrgencia", "riesgoSeguridadVial", "requiereGrua"]);
    expect(options).toMatchObject({ retry: { maxRetries: 0 } });
    expect(result).toMatchObject({
      provider: "TYPESAFE", maintenanceType: "preventivo", urgencyScore: 1.45,
      urgencyProbabilities: { "0": 0.2, "1": 0.55, "2": 0.2, "3": 0.05 },
      usage: { inputTokens: 115, outputTokens: 49 }
    });
  });

  it("rejects malformed or incomplete probability distributions", async () => {
    const systemOne = vi.fn().mockResolvedValue({
      ...response,
      answers: { ...response.answers, nivelUrgencia: { ...response.answers.nivelUrgencia, probabilities: { "0": 0.5, "1": 0.3 } } }
    });
    const provider = new TypeSafeJevProvider({ client: { systemOne } as unknown as TypeSafeClientLike });

    await expect(provider.evaluate({ descripcionProblema: "Diagnóstico con DTC", tipoVehiculo: "auto", codigosOBD: ["P0300"], sintomas: [], origenReporte: "OBD2" }))
      .rejects.toThrow("JEV_INVALID_RESPONSE");
  });
});

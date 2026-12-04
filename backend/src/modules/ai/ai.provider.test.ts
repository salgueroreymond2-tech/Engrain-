import { describe, expect, it, vi } from "vitest";

import { env } from "../../config/env";
import { configuredAiProvider, LocalDiagnosticAIProvider } from "./ai.provider";

describe("LocalDiagnosticAIProvider", () => {
  it("interprets demo DTCs without certifying a repair or mechanical condition", async () => {
    const result = await new LocalDiagnosticAIProvider().analyze({
      kind: "DTC_INTERPRETATION",
      vehicle: { id: "vehicle-1", make: "Honda", model: "Accord", year: 2020, mileageKm: 72_450 },
      diagnostics: [{ id: "scan-1", scannedAt: new Date("2026-11-20T00:00:00.000Z"), mileageKm: 72_450, isSimulated: true, troubleCodes: [{ code: "P0300", severity: "WARNING", description: "Misfire." }] }],
      catalogEntries: [{ id: "chunk-1", documentId: "document-1", chunkId: "chunk-1", code: "P0300", title: "Fallas de encendido", plainLanguage: "La lectura reporta fallas de encendido.", recommendedChecks: ["Revisar el vehículo con personal técnico."], severity: "WARNING", sourceType: "DEMO", sourceName: "ENGRAIN DEMO SEED", sourceUrl: null, sourceVersion: "demo-v1", reviewStatus: "PENDING_REVIEW", isDemo: true }],
      maintenances: [],
      schedules: [],
      mileageLogs: []
    });

    expect(result.findings[0]).toMatchObject({ severity: "WARNING", title: expect.stringContaining("P0300") });
    expect(result.recommendations.join(" ").toLowerCase()).toContain("revisar");
    expect(result.recommendations.join(" ").toLowerCase()).toContain("demostración");
    expect(JSON.stringify(result).toLowerCase()).not.toContain("garantiza");
  });

  it("keeps mileage inconsistencies neutral", async () => {
    const result = await new LocalDiagnosticAIProvider().analyze({
      kind: "INCONSISTENCIES",
      vehicle: { id: "vehicle-1", make: "Honda", model: "Accord", year: 2020, mileageKm: 72_450 },
      diagnostics: [],
      maintenances: [],
      schedules: [],
      mileageLogs: [{ id: "mileage-1", mileageKm: 70_000, recordedAt: new Date(), inconsistencyDetected: true, inconsistencyReason: "Review required." }]
    });

    expect(JSON.stringify(result).toLowerCase()).not.toContain("fraud");
    expect(result.recommendations.join(" ").toLowerCase()).toContain("revisión");
  });
});

it("blocks the legacy remote adapter before sending free-form history", async () => {
  const original = { provider: env.AI_PROVIDER, url: env.AI_API_BASE_URL, key: env.AI_API_KEY };
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  try {
    env.AI_PROVIDER = "openai-compatible";
    env.AI_API_BASE_URL = "https://example.com";
    env.AI_API_KEY = "test-only-key";
    const provider = configuredAiProvider();
    expect(provider).toBeDefined();
    await expect(provider!.analyze({ kind: "HISTORY_QUESTION", question: "Datos personales", vehicle: { id: "1", make: "X", model: "Y", year: 2020, mileageKm: 1 }, diagnostics: [], maintenances: [], schedules: [], mileageLogs: [] })).rejects.toThrow("AI_PRIVACY_GUARD");
    expect(fetchMock).not.toHaveBeenCalled();
  } finally {
    env.AI_PROVIDER = original.provider;
    env.AI_API_BASE_URL = original.url;
    env.AI_API_KEY = original.key;
    vi.unstubAllGlobals();
  }
});

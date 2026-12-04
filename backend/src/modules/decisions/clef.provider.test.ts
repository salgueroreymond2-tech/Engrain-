import { afterEach, describe, expect, it, vi } from "vitest";

import { ClefProvider } from "./clef.provider";
import type { DecisionContext } from "./decision.types";

const context: DecisionContext = {
  vehicle: { id: "vehicle-1", make: "Honda", model: "Accord", year: 2020, mileageKm: 72_450, registeredOrganizationId: null },
  subjectType: "VEHICLE_INCIDENT",
  description: "Battery warning light.",
  diagnostics: [],
  mileageLogs: [],
  maintenanceCount: 1
};

afterEach(() => vi.unstubAllGlobals());

describe("ClefProvider", () => {
  it("uses the documented Workers AI Clef REST endpoint and parses choice responses", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      success: true,
      result: {
        answers: {
          category: { choice: "ELECTRICAL", confidence: 0.81 },
          priority: { choice: "HIGH" },
          responsibleDepartment: { choice: "WORKSHOP_ELECTRICAL" }
        }
      }
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const provider = new ClefProvider({ accountId: "account-id", token: "server-token", model: "clef", timeoutMs: 1_000 });

    const result = await provider.decide(context);

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.cloudflare.com/client/v4/accounts/account-id/ai/run/@cf/cloudflare/clef",
      expect.objectContaining({ method: "POST", headers: expect.objectContaining({ Authorization: "Bearer server-token" }) })
    );
    const sentBody = String(fetchMock.mock.calls[0][1].body);
    expect(sentBody).not.toContain(context.description);
    expect(sentBody).not.toContain(context.vehicle.id);
    expect(result).toMatchObject({ category: "ELECTRICAL", priority: "HIGH", responsibleDepartment: "WORKSHOP_ELECTRICAL", confidence: 0.81, provider: "CLEF", model: "clef" });
  });

  it("does not present an unconfigured adapter as ready", () => {
    expect(new ClefProvider({ accountId: undefined, token: undefined }).isConfigured()).toBe(false);
  });
});

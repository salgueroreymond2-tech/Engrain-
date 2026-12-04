import { describe, expect, it } from "vitest";

import { EXTERNAL_AGENT_TOOLS, minimizeProviderToolData } from "./provider-data-minimization";

describe("provider data minimization", () => {
  it("keeps only technical fields for diagnostics and excludes vehicle identifiers", () => {
    const result = minimizeProviderToolData("getDiagnosticScans", {
      vehicleId: "vehicle-secret-id",
      scans: [{ id: "scan-private-id", status: "SUCCESS", mileageKm: 42000, plate: "ABC123", troubleCodes: [{ code: "P0420", severity: "WARNING", status: "ACTIVE", description: "free text" }] }]
    });

    expect(JSON.stringify(result)).not.toContain("vehicle-secret-id");
    expect(JSON.stringify(result)).not.toContain("scan-private-id");
    expect(JSON.stringify(result)).not.toContain("ABC123");
    expect(JSON.stringify(result)).not.toContain("free text");
    expect(result).toMatchObject({ scans: [{ status: "SUCCESS", mileageKm: 42000, troubleCodes: [{ code: "P0420", severity: "WARNING", status: "ACTIVE" }] }] });
  });

  it("does not expose workshop identity, order titles, or order IDs", () => {
    const result = minimizeProviderToolData("getWorkshopOrders", {
      organization: "Taller Privado",
      organizationId: "organization-secret-id",
      orders: [{ id: "work-order-id", title: "Cliente Jane Doe", status: "IN_PROGRESS" }],
      count: 3,
      openCount: 2
    });

    expect(JSON.stringify(result)).not.toContain("Taller Privado");
    expect(JSON.stringify(result)).not.toContain("organization-secret-id");
    expect(JSON.stringify(result)).not.toContain("work-order-id");
    expect(JSON.stringify(result)).not.toContain("Jane Doe");
    expect(result).toEqual({ count: 3, openCount: 2 });
  });

  it("never sends evidence, recovered documents, or unrestricted history to a provider", () => {
    for (const toolName of ["getVehicleDocuments", "getVehicleHistory", "getOfficialVehicleStudy", "retrieveAutomotiveKnowledge"]) {
      expect(EXTERNAL_AGENT_TOOLS.has(toolName)).toBe(false);
      expect(minimizeProviderToolData(toolName, { owner: "Private", documentText: "secret" })).toEqual({ unavailableToExternalProvider: true });
    }
  });
});

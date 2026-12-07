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

  it("sends only cited, bounded excerpts from authorized RAG sources", () => {
    const result = minimizeProviderToolData("retrieveAutomotiveKnowledge", {
      retrievalStrategy: "POSTGRES_FTS",
      sources: [{ documentId: "doc-secret", chunkId: "chunk-secret", title: "Engine manual", sourceType: "RAG_CHUNK", excerpt: "Inspect the intake system.", sourceEntityId: "entity-secret", metadata: { ownerEmail: "private@example.test" } }]
    });
    expect(EXTERNAL_AGENT_TOOLS.has("retrieveAutomotiveKnowledge")).toBe(true);
    expect(JSON.stringify(result)).not.toContain("doc-secret");
    expect(JSON.stringify(result)).not.toContain("chunk-secret");
    expect(JSON.stringify(result)).not.toContain("entity-secret");
    expect(JSON.stringify(result)).not.toContain("private@example.test");
    expect(result).toMatchObject({ retrievalStrategy: "POSTGRES_FTS", sources: [{ title: "Engine manual", sourceType: "RAG_CHUNK", excerpt: "Inspect the intake system." }] });
  });

  it("sends only aggregate evidence metadata and saved-study status to the provider", () => {
    const evidence = minimizeProviderToolData("getVehicleDocuments", {
      count: 1,
      documents: [{ id: "evidence-secret", type: "INVOICE", mimeType: "application/pdf", fileName: "customer-name.pdf", sha256: "hash-secret", linkedRecordId: "record-secret" }]
    });
    expect(evidence).toEqual({ count: 1, byType: { INVOICE: 1 }, byMimeType: { "application/pdf": 1 }, binaryContentAccessed: false });
    expect(JSON.stringify(evidence)).not.toContain("evidence-secret");
    expect(JSON.stringify(evidence)).not.toContain("customer-name");

    const study = minimizeProviderToolData("getOfficialVehicleStudy", {
      studyId: "study-secret", available: true,
      sections: [{ key: "REGISTRY", status: "AVAILABLE", provenance: "OFFICIAL", checkedAt: "2026-12-01T00:00:00Z", result: { ownerName: "Private" }, isSimulated: false }]
    });
    expect(JSON.stringify(study)).not.toContain("study-secret");
    expect(JSON.stringify(study)).not.toContain("Private");
    expect(study).toMatchObject({ available: true, sections: [{ key: "REGISTRY", status: "AVAILABLE", provenance: "OFFICIAL", isSimulated: false }] });
  });

  it("never sends unrestricted history to a provider", () => {
    for (const toolName of ["getVehicleHistory"]) {
      expect(EXTERNAL_AGENT_TOOLS.has(toolName)).toBe(false);
      expect(minimizeProviderToolData(toolName, { owner: "Private", documentText: "secret" })).toEqual({ unavailableToExternalProvider: true });
    }
  });
});

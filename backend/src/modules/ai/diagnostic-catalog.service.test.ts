import { afterEach, describe, expect, it, vi } from "vitest";

import { prisma } from "../../lib/prisma";
import { DiagnosticCatalogService } from "./diagnostic-catalog.service";

afterEach(() => vi.restoreAllMocks());

describe("DiagnosticCatalogService", () => {
  it("loads DTC facts through Prisma and returns a citation to the database chunk", async () => {
    const query = vi.spyOn(prisma.documentChunk, "findMany").mockResolvedValue([{
      id: "chunk-123",
      documentId: "doc-123",
      sequence: 0,
      content: "P0420: Catalyst efficiency below threshold",
      contentHash: "a".repeat(64),
      tokenEstimate: 10,
      metadata: {
        code: "P0420", title: "Eficiencia del catalizador", plainLanguage: "La lectura reporta eficiencia inferior al umbral.",
        recommendedChecks: ["Revisar documentación técnica."], severity: "WARNING", sourceType: "DEMO",
        sourceName: "ENGRAIN DEMO SEED", sourceVersion: "demo-v1", reviewStatus: "PENDING_REVIEW", isDemo: true
      },
      createdAt: new Date(),
      document: { id: "doc-123", title: "Catálogo DTC demo", metadata: { sourceVersion: "demo-v1" } }
    }] as never);
    const service = new DiagnosticCatalogService();

    const entries = await service.findByCodes(["p0420"]);
    const citation = service.citation(entries[0]);

    expect(query).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        document: { is: { scope: "PLATFORM", sourceType: "DTC_CATALOG", status: "READY", injectionRisk: false } },
        OR: [{ content: { contains: "P0420:" } }]
      })
    }));
    expect(entries[0]).toMatchObject({ code: "P0420", isDemo: true, reviewStatus: "PENDING_REVIEW" });
    expect(citation).toMatchObject({ documentId: "doc-123", chunkId: "chunk-123", sourceType: "DTC_CATALOG" });
  });

  it("does not invent a catalog entry when a code is not found in the database", async () => {
    const query = vi.spyOn(prisma.documentChunk, "findMany").mockResolvedValue([]);
    const entries = await new DiagnosticCatalogService().findByCodes(["P9999"]);

    expect(entries).toEqual([]);
    expect(query).toHaveBeenCalledTimes(1);
  });

  it("rejects malformed codes before querying Prisma", async () => {
    const query = vi.spyOn(prisma.documentChunk, "findMany");
    await expect(new DiagnosticCatalogService().findByCodes(["DROP TABLE", "bad-code"])).resolves.toEqual([]);
    expect(query).not.toHaveBeenCalled();
  });
});

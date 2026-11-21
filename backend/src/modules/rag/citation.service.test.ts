import { describe, expect, it } from "vitest";

import { citationService } from "./citation.service";

describe("CitationService", () => {
  it("creates stable client references without inventing a source", () => {
    const citations = citationService.citations([{ documentId: "document-a", chunkId: "chunk-a", title: "Honda manual", sourceType: "AUTOMOTIVE_MANUAL", excerpt: "Use the specified viscosity.", score: 0.8 }]);

    expect(citations).toEqual([expect.objectContaining({ key: "S1", documentId: "document-a", chunkId: "chunk-a" })]);
  });
});

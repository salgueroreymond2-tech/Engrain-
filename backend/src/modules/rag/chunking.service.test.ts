import { describe, expect, it } from "vitest";

import { chunkingService } from "./chunking.service";

describe("ChunkingService", () => {
  it("creates deterministic, ordered chunks with integrity hashes", () => {
    const text = Array.from({ length: 40 }, (_, index) => `Maintenance instruction ${index} for oil, coolant and spark plugs.`).join(" ");
    const chunks = chunkingService.chunk(text, { maxChars: 220, overlapChars: 30 });

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.map((chunk) => chunk.sequence)).toEqual(chunks.map((_, index) => index));
    expect(chunks.every((chunk) => /^[a-f0-9]{64}$/.test(chunk.contentHash))).toBe(true);
  });
});

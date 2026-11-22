import { createHash } from "node:crypto";

export type TextChunk = { sequence: number; content: string; contentHash: string; tokenEstimate: number; metadata: { start: number; end: number } };

const digest = (value: string) => createHash("sha256").update(value).digest("hex");

/** Deterministic paragraph-aware chunks; token estimate is only a context-budget heuristic. */
export class ChunkingService {
  chunk(text: string, options: { maxChars?: number; overlapChars?: number } = {}): TextChunk[] {
    const maxChars = options.maxChars ?? 1_200;
    const overlapChars = options.overlapChars ?? 180;
    const normalized = text.replace(/\s+/g, " ").trim();
    const chunks: TextChunk[] = [];
    let start = 0;
    let sequence = 0;

    while (start < normalized.length) {
      let end = Math.min(normalized.length, start + maxChars);
      if (end < normalized.length) {
        const sentenceBoundary = Math.max(normalized.lastIndexOf(". ", end), normalized.lastIndexOf("; ", end), normalized.lastIndexOf("? ", end));
        if (sentenceBoundary > start + Math.floor(maxChars * 0.55)) end = sentenceBoundary + 1;
      }
      const content = normalized.slice(start, end).trim();
      if (content) {
        chunks.push({ sequence, content, contentHash: digest(content), tokenEstimate: Math.ceil(content.length / 4), metadata: { start, end } });
        sequence += 1;
      }
      if (end >= normalized.length) break;
      start = Math.max(end - overlapChars, start + 1);
    }
    return chunks;
  }
}

export const chunkingService = new ChunkingService();

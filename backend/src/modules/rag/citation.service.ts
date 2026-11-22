export type RetrievedSource = {
  documentId?: string;
  chunkId?: string;
  sourceEntityType?: string;
  sourceEntityId?: string;
  title: string;
  sourceType: string;
  excerpt: string;
  score: number;
  metadata?: Record<string, unknown>;
};

export type Citation = {
  key: string;
  title: string;
  sourceType: string;
  documentId?: string;
  chunkId?: string;
  sourceEntityType?: string;
  sourceEntityId?: string;
  excerpt: string;
  score: number;
  metadata?: Record<string, unknown>;
};

export class CitationService {
  citations(sources: RetrievedSource[]): Citation[] {
    return sources.map((source, index) => ({
      key: `S${index + 1}`,
      title: source.title,
      sourceType: source.sourceType,
      ...(source.documentId ? { documentId: source.documentId } : {}),
      ...(source.chunkId ? { chunkId: source.chunkId } : {}),
      ...(source.sourceEntityType ? { sourceEntityType: source.sourceEntityType } : {}),
      ...(source.sourceEntityId ? { sourceEntityId: source.sourceEntityId } : {}),
      excerpt: source.excerpt.slice(0, 700),
      score: Number(source.score.toFixed(6)),
      ...(source.metadata ? { metadata: source.metadata } : {})
    }));
  }

  promptContext(sources: RetrievedSource[]): string {
    return sources.map((source, index) => {
      const key = `S${index + 1}`;
      return `<source id="${key}" type="${source.sourceType}" title="${source.title.replace(/[<>]/g, "")}">\n${source.excerpt}\n</source>`;
    }).join("\n\n");
  }
}

export const citationService = new CitationService();

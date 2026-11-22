/** A catalog row loaded from PostgreSQL through Prisma. */
export type DiagnosticCatalogEntry = {
  id: string;
  documentId: string;
  chunkId: string;
  code: string;
  title: string;
  plainLanguage: string;
  recommendedChecks: string[];
  severity: "INFO" | "WARNING" | "CRITICAL";
  sourceType: string;
  sourceName: string;
  sourceUrl: string | null;
  sourceVersion: string | null;
  reviewStatus: string;
  isDemo: boolean;
};

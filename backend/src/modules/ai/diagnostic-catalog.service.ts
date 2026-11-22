import { prisma } from "../../lib/prisma";
import type { RetrievedSource } from "../rag/citation.service";
import { promptInjectionSignals } from "../rag/text-extraction.service";
import type { DiagnosticCatalogEntry } from "./diagnostic-catalog";

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;

const asString = (value: unknown): string | undefined => typeof value === "string" ? value : undefined;

export class DiagnosticCatalogService {
  async findByCodes(codes: string[]): Promise<DiagnosticCatalogEntry[]> {
    const normalizedCodes = [...new Set(codes.map((code) => code.trim().toUpperCase()).filter((code) => /^[PBCU][0-9A-F]{4}$/.test(code)))];
    if (!normalizedCodes.length) return [];

    const chunks = await prisma.documentChunk.findMany({
      where: {
        document: { is: { scope: "PLATFORM", sourceType: "DTC_CATALOG", status: "READY", injectionRisk: false } },
        OR: normalizedCodes.map((code) => ({ content: { contains: `${code}:` } }))
      },
      include: { document: { select: { id: true, title: true, metadata: true } } },
      orderBy: [{ documentId: "asc" }, { sequence: "asc" }],
      take: Math.min(200, normalizedCodes.length * 10)
    });
    const wanted = new Set(normalizedCodes);
    const entries = new Map<string, DiagnosticCatalogEntry>();

    for (const chunk of chunks) {
      const metadata = asRecord(chunk.metadata);
      const code = asString(metadata?.code)?.toUpperCase();
      const title = asString(metadata?.title);
      const plainLanguage = asString(metadata?.plainLanguage);
      if (!metadata || !code || !wanted.has(code) || !title || !plainLanguage || entries.has(code)) continue;
      if (promptInjectionSignals(chunk.content).length > 0) continue;

      entries.set(code, {
        id: chunk.id,
        documentId: chunk.document.id,
        chunkId: chunk.id,
        code,
        title,
        plainLanguage,
        recommendedChecks: Array.isArray(metadata.recommendedChecks) ? metadata.recommendedChecks.filter((item): item is string => typeof item === "string").slice(0, 12) : [],
        severity: metadata.severity === "CRITICAL" || metadata.severity === "WARNING" ? metadata.severity : "INFO",
        sourceType: asString(metadata.sourceType) ?? "DTC_CATALOG",
        sourceName: asString(metadata.sourceName) ?? chunk.document.title,
        sourceUrl: asString(metadata.sourceUrl) ?? null,
        sourceVersion: asString(metadata.sourceVersion) ?? null,
        reviewStatus: asString(metadata.reviewStatus) ?? "PENDING_REVIEW",
        isDemo: metadata.isDemo !== false
      });
    }
    return normalizedCodes.flatMap((code) => entries.has(code) ? [entries.get(code)!] : []);
  }

  citation(entry: DiagnosticCatalogEntry): RetrievedSource {
    return {
      documentId: entry.documentId,
      chunkId: entry.chunkId,
      sourceEntityType: "DiagnosticCodeCatalogEntry",
      sourceEntityId: entry.id,
      sourceType: "DTC_CATALOG",
      title: `${entry.code}: ${entry.title}`,
      excerpt: `${entry.plainLanguage} ${entry.recommendedChecks.length ? `Revisiones sugeridas: ${entry.recommendedChecks.join("; ")}.` : "La ficha no contiene revisiones sugeridas."} El código no confirma por sí solo una causa ni una reparación. Fuente: ${entry.sourceName}${entry.sourceUrl ? ` (${entry.sourceUrl})` : ""}; versión: ${entry.sourceVersion ?? "no declarada"}; revisión: ${entry.reviewStatus}; ${entry.isDemo ? "dato de demostración" : "dato de catálogo"}.`,
      score: 1,
      metadata: {
        catalogId: entry.id,
        severity: entry.severity,
        sourceName: entry.sourceName,
        sourceUrl: entry.sourceUrl,
        sourceVersion: entry.sourceVersion,
        reviewStatus: entry.reviewStatus,
        isDemo: entry.isDemo
      }
    };
  }
}

export const diagnosticCatalogService = new DiagnosticCatalogService();

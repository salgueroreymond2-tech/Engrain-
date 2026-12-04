import { Prisma, type UserRole } from "../../generated/prisma/client";

import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { vehicleService } from "../vehicles/vehicle.service";
import { promptInjectionSignals } from "./text-extraction.service";
import type { RetrievedSource } from "./citation.service";
import { ServiceVerificationProjections } from "../service-verification/service-verification.service";

type Actor = { id: string; role: UserRole };
type RetrievalInput = { question: string; actor: Actor; vehicleId?: string; organizationId?: string };
type FtsChunk = { id: string; documentId: string; sequence: number; content: string; metadata: unknown; score: number | string };

const normalizeTerms = (value: string) => value
  .normalize("NFKC")
  .replace(/[^\p{L}\p{N}\s-]/gu, " ")
  .replace(/\s+/g, " ")
  .trim()
  .slice(0, 500);

const excerpt = (value: string, max = 1_400) => value.replace(/\s+/g, " ").trim().slice(0, max);

const overlapScore = (query: string, content: string): number => {
  const terms = new Set(normalizeTerms(query).toLocaleLowerCase().split(" ").filter((term) => term.length >= 3));
  if (!terms.size) return 0;
  const normalized = content.toLocaleLowerCase();
  let hits = 0;
  for (const term of terms) if (normalized.includes(term)) hits += 1;
  return hits / terms.size;
};

const asMetadata = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;

const stripPrivateStudyFields = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(stripPrivateStudyFields);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value as Record<string, unknown>)
    .filter(([key]) => !/(owner|email|phone|address|person|contact|identity|full.?name|vin|plate|storage.?key|fileName|uploaded.?by|created.?by|password|token|session)/i.test(key))
    .map(([key, item]) => [key, stripPrivateStudyFields(item)]));
};

export type RetrievalResult = { sources: RetrievedSource[]; filteredChunkCount: number; retrievalStrategy: "POSTGRES_FTS" | "LEXICAL_FALLBACK" | "NO_EVIDENCE" };

export class RetrievalService {
  private async authorizedOrganizationIds(actor: Actor, requestedOrganizationId?: string): Promise<string[]> {
    if (actor.role === "SUPER_ADMIN" && !requestedOrganizationId) return [];
    const memberships = await prisma.organizationMember.findMany({ where: { userId: actor.id, status: "ACTIVE" }, select: { organizationId: true } });
    const ids = memberships.map((membership) => membership.organizationId);
    if (requestedOrganizationId && actor.role !== "SUPER_ADMIN" && !ids.includes(requestedOrganizationId)) {
      throw new AppError(404, "ORGANIZATION_NOT_FOUND", "The requested organization is not available.");
    }
    return requestedOrganizationId ? [requestedOrganizationId] : ids;
  }

  private async historySources(vehicleId: string, question: string): Promise<{ sources: RetrievedSource[]; filtered: number }> {
    const verificationByRecord = await ServiceVerificationProjections.forVehicle(vehicleId);
    const [maintenances, workOrders, diagnostics, evidences, studySources] = await Promise.all([
      prisma.maintenanceRecord.findMany({
        where: { vehicleId },
        select: { id: true, title: true, description: true, status: true, performedAt: true, mileageKm: true, procedures: { select: { name: true, description: true } }, parts: { select: { name: true, partNumber: true } } },
        orderBy: { performedAt: "desc" }, take: 40
      }),
      prisma.workOrder.findMany({ where: { vehicleId }, select: { id: true, reference: true, title: true, description: true, status: true, openedAt: true, closedAt: true }, orderBy: { openedAt: "desc" }, take: 30 }),
      prisma.diagnosticScan.findMany({
        where: { vehicleId },
        select: { id: true, scannedAt: true, status: true, mileageKm: true, isSimulated: true, troubleCodes: { select: { code: true, severity: true, description: true } } },
        orderBy: { scannedAt: "desc" }, take: 30
      }),
      prisma.serviceEvidence.findMany({
        where: { OR: [{ maintenanceRecord: { vehicleId } }, { workOrder: { vehicleId } }, { diagnosticScan: { vehicleId } }] },
        select: { id: true, fileName: true, mimeType: true, sha256: true, type: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 30
      }),
      prisma.vehicleStudySource.findMany({
        where: { section: { isSimulated: false, study: { vehicleId, isSimulated: false } }, isSimulated: false },
        select: { id: true, sourceEntityType: true, sourceEntityId: true, sourceName: true, provenance: true, availability: true, observedAt: true, validUntil: true, result: true, warnings: true, section: { select: { key: true, status: true } } },
        orderBy: { observedAt: "desc" }, take: 60
      })
    ]);

    const candidates: RetrievedSource[] = [
      ...maintenances.map((record) => {
        const verification = verificationByRecord.get(record.id);
        const text = [record.title, record.description, `status ${record.status}`, `verification ${verification?.state ?? "DECLARED"}`, verification?.isSimulated ? "SIMULATED demonstration data" : "not marked simulated", record.mileageKm ? `${record.mileageKm} km` : "", ...record.procedures.flatMap((item) => [item.name, item.description ?? ""]), ...record.parts.flatMap((item) => [item.name, item.partNumber ?? ""])].filter(Boolean).join(". ");
        return { sourceEntityType: "MaintenanceRecord", sourceEntityId: record.id, title: record.title, sourceType: "MAINTENANCE_RECORD", excerpt: excerpt(text), score: overlapScore(question, text), metadata: { performedAt: record.performedAt?.toISOString(), status: record.status, serviceVerificationState: verification?.state ?? "DECLARED", isSimulated: verification?.isSimulated ?? false, evidenceCount: verification?.evidenceCount ?? 0, lastVerifiedAt: verification?.lastVerifiedAt?.toISOString() ?? null } };
      }),
      ...workOrders.map((order) => {
        const text = [order.reference, order.title, order.description, order.status].filter(Boolean).join(". ");
        return { sourceEntityType: "WorkOrder", sourceEntityId: order.id, title: `${order.reference}: ${order.title}`, sourceType: "WORK_ORDER", excerpt: excerpt(text), score: overlapScore(question, text), metadata: { openedAt: order.openedAt.toISOString(), status: order.status } };
      }),
      ...diagnostics.map((scan) => {
        const text = [`diagnostic ${scan.status}`, ...scan.troubleCodes.map((code) => `${code.code} ${code.severity} ${code.description ?? ""}`)].join(". ");
        return { sourceEntityType: "DiagnosticScan", sourceEntityId: scan.id, title: `Diagnostic ${scan.scannedAt.toISOString().slice(0, 10)}`, sourceType: "DIAGNOSTIC_SCAN", excerpt: excerpt(text), score: overlapScore(question, text), metadata: { scannedAt: scan.scannedAt.toISOString(), isSimulated: scan.isSimulated } };
      }),
      ...evidences.map((evidence) => {
        const text = `${evidence.type} ${evidence.fileName} ${evidence.mimeType} sha256 ${evidence.sha256}`;
        return { sourceEntityType: "ServiceEvidence", sourceEntityId: evidence.id, title: evidence.fileName, sourceType: "EVIDENCE", excerpt: "Evidence metadata is available; its binary content is not parsed by this API.", score: overlapScore(question, text), metadata: { mimeType: evidence.mimeType, sha256: evidence.sha256, type: evidence.type } };
      }),
      ...studySources.map((source) => {
        const safeResult = stripPrivateStudyFields({ result: source.result, warnings: source.warnings, section: source.section.key, status: source.section.status });
        const text = JSON.stringify(safeResult);
        return {
          sourceEntityType: "VehicleStudySource",
          sourceEntityId: source.id,
          title: `${source.section.key}: ${source.sourceName}`,
          sourceType: "VEHICLE_STUDY_SOURCE",
          excerpt: excerpt(text),
          score: overlapScore(question, text),
          metadata: { sectionKey: source.section.key, sectionStatus: source.section.status, sourceName: source.sourceName, provenance: source.provenance, availability: source.availability, observedAt: source.observedAt?.toISOString(), validUntil: source.validUntil?.toISOString() }
        };
      })
    ];
    const safe = candidates.filter((candidate) => promptInjectionSignals(candidate.excerpt).length === 0 && candidate.score > 0);
    return { sources: safe, filtered: candidates.length - safe.length };
  }

  async retrieve(input: RetrievalInput): Promise<RetrievalResult> {
    if (input.vehicleId) await vehicleService.accessFor(input.vehicleId, input.actor);
    const organizationIds = await this.authorizedOrganizationIds(input.actor, input.organizationId);
    const terms = normalizeTerms(input.question);
    if (!terms) return { sources: [], filteredChunkCount: 0, retrievalStrategy: "NO_EVIDENCE" };

    const documents = await prisma.knowledgeDocument.findMany({
      where: {
        status: "READY",
        OR: [
          { scope: "PLATFORM" },
          ...(input.vehicleId ? [{ scope: "VEHICLE" as const, vehicleId: input.vehicleId }] : []),
          ...(organizationIds.length ? [{ scope: "ORGANIZATION" as const, organizationId: { in: organizationIds } }] : [])
        ]
      },
      select: { id: true, title: true, sourceType: true, metadata: true }
    });
    const documentById = new Map(documents.map((document) => [document.id, document]));
    let filtered = 0;
    let documentSources: RetrievedSource[] = [];
    let strategy: RetrievalResult["retrievalStrategy"] = "POSTGRES_FTS";

    if (documents.length) {
      const documentIds = documents.map((document) => document.id);
      const lexicalFallback = async () => {
        strategy = "LEXICAL_FALLBACK";
        const chunks = await prisma.documentChunk.findMany({ where: { documentId: { in: documentIds } }, include: { document: { select: { title: true, sourceType: true } } }, take: 200 });
        return chunks
          .map((chunk) => ({ documentId: chunk.documentId, chunkId: chunk.id, title: chunk.document.title, sourceType: chunk.document.sourceType, excerpt: excerpt(chunk.content), score: overlapScore(terms, chunk.content), metadata: asMetadata(chunk.metadata) }))
          .filter((chunk) => {
            if (promptInjectionSignals(chunk.excerpt).length) { filtered += 1; return false; }
            return chunk.score > 0;
          })
          .sort((left, right) => right.score - left.score)
          .slice(0, env.RAG_MAX_CHUNKS);
      };
      try {
        const rows = await prisma.$queryRaw<FtsChunk[]>(Prisma.sql`
          SELECT c."id", c."documentId", c."sequence", c."content", c."metadata",
            ts_rank_cd(to_tsvector('simple', c."content"), websearch_to_tsquery('simple', ${terms})) AS "score"
          FROM "document_chunks" c
          WHERE c."documentId" IN (${Prisma.join(documentIds)})
            AND to_tsvector('simple', c."content") @@ websearch_to_tsquery('simple', ${terms})
          ORDER BY "score" DESC, c."sequence" ASC
          LIMIT ${env.RAG_MAX_CHUNKS}
        `);
        documentSources = rows.flatMap((row) => {
          if (promptInjectionSignals(row.content).length) {
            filtered += 1;
            return [];
          }
          const document = documentById.get(row.documentId);
          if (!document) return [];
          return [{ documentId: document.id, chunkId: row.id, title: document.title, sourceType: document.sourceType, excerpt: excerpt(row.content), score: Number(row.score), metadata: asMetadata(row.metadata) }];
        });
        if (!documentSources.length) documentSources = await lexicalFallback();
      } catch {
        documentSources = await lexicalFallback();
      }
    }

    const history = input.vehicleId ? await this.historySources(input.vehicleId, input.question) : { sources: [], filtered: 0 };
    filtered += history.filtered;
    const sources = [...documentSources, ...history.sources]
      .sort((left, right) => right.score - left.score)
      .slice(0, env.RAG_MAX_CHUNKS);
    return { sources, filteredChunkCount: filtered, retrievalStrategy: sources.length ? strategy : "NO_EVIDENCE" };
  }
}

export const retrievalService = new RetrievalService();

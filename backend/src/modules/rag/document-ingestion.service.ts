import { env } from "../../config/env";
import { enqueueContextualTask } from "../agents/contextual.queue";
import { createHash } from "node:crypto";
import type { UserRole } from "../../generated/prisma/client";

import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAudit } from "../../shared/services/audit.service";
import { mayManageVehicle } from "../vehicles/vehicle-access.policy";
import { vehicleService } from "../vehicles/vehicle.service";
import { chunkingService } from "./chunking.service";
import { textExtractionService } from "./text-extraction.service";

type Actor = { id: string; role: UserRole };
export type IngestDocumentInput = {
  scope: "PLATFORM" | "ORGANIZATION" | "VEHICLE";
  sourceType: "AUTOMOTIVE_MANUAL" | "PDF" | "DTC_CATALOG" | "MAINTENANCE_RECORD" | "WORK_ORDER" | "DIAGNOSTIC_SCAN" | "INVOICE" | "EVIDENCE" | "TEXTUAL_EVIDENCE" | "DEMO";
  title: string;
  originalFileName?: string;
  mimeType: string;
  text: string;
  organizationId?: string;
  vehicleId?: string;
  sourceEntityType?: string;
  sourceEntityId?: string;
  rightsConfirmed: true;
  metadata?: Record<string, unknown>;
};

const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export class DocumentIngestionService {
  private async authorizeWrite(input: IngestDocumentInput, actor: Actor) {
    if (input.scope === "PLATFORM") {
      if (actor.role !== "SUPER_ADMIN") throw new AppError(403, "FORBIDDEN", "Only a super administrator may ingest platform knowledge.");
      if (input.organizationId || input.vehicleId) throw new AppError(422, "VALIDATION_ERROR", "Platform knowledge cannot be linked to an organization or vehicle.");
      return;
    }
    if (input.scope === "ORGANIZATION") {
      if (!input.organizationId || input.vehicleId) throw new AppError(422, "VALIDATION_ERROR", "Organization knowledge requires organizationId and no vehicleId.");
      if (actor.role === "SUPER_ADMIN") return;
      const membership = await prisma.organizationMember.findFirst({ where: { organizationId: input.organizationId, userId: actor.id, status: "ACTIVE" }, select: { role: true } });
      if (!membership || !["WORKSHOP_ADMIN", "DEALERSHIP_ADMIN"].includes(membership.role)) {
        throw new AppError(403, "FORBIDDEN", "An active organization administrator is required to ingest organization knowledge.");
      }
      return;
    }
    if (!input.vehicleId) throw new AppError(422, "VALIDATION_ERROR", "Vehicle knowledge requires vehicleId.");
    const access = await vehicleService.accessFor(input.vehicleId, actor);
    if (!mayManageVehicle(access)) throw new AppError(403, "FORBIDDEN", "Manage access is required to ingest vehicle knowledge.");
    if (input.organizationId && actor.role !== "SUPER_ADMIN") {
      const membership = await prisma.organizationMember.findFirst({ where: { organizationId: input.organizationId, userId: actor.id, status: "ACTIVE" }, select: { id: true } });
      if (!membership) throw new AppError(403, "FORBIDDEN", "Active organization membership is required for this document context.");
    }
  }

  async ingest(input: IngestDocumentInput, actor: Actor, requestId?: string) {
    await this.authorizeWrite(input, actor);
    const extracted = textExtractionService.extract({ text: input.text, mimeType: input.mimeType });
    const chunks = chunkingService.chunk(extracted.text);
    if (!chunks.length) throw new AppError(422, "DOCUMENT_CHUNKING_FAILED", "No searchable chunks could be created from this document.");

    return prisma.$transaction(async (transaction) => {
      const document = await transaction.knowledgeDocument.create({
        data: {
          scope: input.scope,
          sourceType: input.sourceType,
          status: "PROCESSING",
          title: input.title,
          originalFileName: input.originalFileName,
          mimeType: input.mimeType,
          sourceEntityType: input.sourceEntityType,
          sourceEntityId: input.sourceEntityId,
          organizationId: input.organizationId,
          vehicleId: input.vehicleId,
          uploadedByUserId: actor.id,
          contentHash: digest(extracted.text),
          textLength: extracted.text.length,
          extractionMethod: extracted.method,
          injectionRisk: extracted.injectionSignals.length > 0,
          injectionSignals: extracted.injectionSignals,
          metadata: { ...(input.metadata ?? {}), rightsConfirmed: true }
        }
      });
      await transaction.documentChunk.createMany({ data: chunks.map((chunk) => ({ documentId: document.id, sequence: chunk.sequence, content: chunk.content, contentHash: chunk.contentHash, tokenEstimate: chunk.tokenEstimate, metadata: chunk.metadata })) });
      const ready = await transaction.knowledgeDocument.update({ where: { id: document.id }, data: { status: "READY", processedAt: new Date() } });
      await writeAudit({
        actorUserId: actor.id,
        organizationId: input.organizationId,
        vehicleId: input.vehicleId,
        action: "KNOWLEDGE_INGESTED",
        entityType: "KnowledgeDocument",
        entityId: document.id,
        requestId,
        metadata: { scope: input.scope, sourceType: input.sourceType, chunks: chunks.length, injectionRisk: extracted.injectionSignals.length > 0 }
      }, transaction);
      if (input.vehicleId && env.AI_CONTEXTUAL_ENABLED) await enqueueContextualTask(transaction, {
        actor, vehicleId: input.vehicleId, module: "knowledge", revision: `KNOWLEDGE_INDEXED:${document.id}:${ready.updatedAt.toISOString()}`, trigger: "KNOWLEDGE_INDEXED"
      });
      return { ...ready, chunkCount: chunks.length };
    });
  }

  private async authorizeRead(document: { scope: string; organizationId: string | null; vehicleId: string | null }, actor: Actor) {
    if (document.scope === "PLATFORM") return;
    if (document.scope === "VEHICLE" && document.vehicleId) {
      await vehicleService.accessFor(document.vehicleId, actor);
      return;
    }
    if (document.scope === "ORGANIZATION" && document.organizationId) {
      if (actor.role === "SUPER_ADMIN") return;
      const membership = await prisma.organizationMember.findFirst({ where: { organizationId: document.organizationId, userId: actor.id, status: "ACTIVE" }, select: { id: true } });
      if (membership) return;
    }
    throw new AppError(404, "KNOWLEDGE_DOCUMENT_NOT_FOUND", "The requested knowledge document is not available.");
  }

  async getDocument(id: string, actor: Actor) {
    const document = await prisma.knowledgeDocument.findUnique({ where: { id }, include: { _count: { select: { chunks: true } } } });
    if (!document) throw new AppError(404, "KNOWLEDGE_DOCUMENT_NOT_FOUND", "The requested knowledge document does not exist.");
    await this.authorizeRead(document, actor);
    const { _count, ...metadata } = document;
    return { ...metadata, chunkCount: _count.chunks };
  }
}

export const documentIngestionService = new DocumentIngestionService();

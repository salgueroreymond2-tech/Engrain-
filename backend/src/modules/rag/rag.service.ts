import { createHash } from "node:crypto";
import type { Prisma, UserRole } from "@prisma/client";

import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAudit } from "../../shared/services/audit.service";
import { vehicleService } from "../vehicles/vehicle.service";
import { citationService, type Citation } from "./citation.service";
import { deepSeekService } from "./deepseek.service";
import { retrievalService } from "./retrieval.service";
import { aiGovernanceLoggingService } from "../governance/ai-governance-logging.service";
import { promptInjectionSignals } from "./text-extraction.service";

type Actor = { id: string; role: UserRole };
type AskInput = { question: string; vehicleId?: string; organizationId?: string; conversationId?: string };

const questionHash = (question: string) => createHash("sha256").update(question).digest("hex");
const localEvidenceAnswer = (citations: Citation[]) => citations.length
  ? `Encontré ${citations.length} fuente(s) autorizada(s) relacionada(s) con la consulta. Revisa las citas ${citations.map((citation) => `[${citation.key}]`).join(", ")}. Esta respuesta no certifica reparaciones ni el estado mecánico del vehículo.`
  : "No existe evidencia autorizada suficiente para responder esa pregunta. Registra o comparte documentos, mantenimientos o diagnósticos verificables antes de sacar una conclusión.";

export class RagService {
  private async ensureConversation(input: AskInput, actor: Actor) {
    if (!input.conversationId) {
      return prisma.aIConversation.create({
        data: { userId: actor.id, vehicleId: input.vehicleId, organizationId: input.organizationId, title: input.question.slice(0, 160) }
      });
    }
    const conversation = await prisma.aIConversation.findFirst({ where: { id: input.conversationId, userId: actor.id } });
    if (!conversation) throw new AppError(404, "AI_CONVERSATION_NOT_FOUND", "The requested conversation is not available.");
    if (conversation.vehicleId !== (input.vehicleId ?? null) || conversation.organizationId !== (input.organizationId ?? null)) {
      throw new AppError(409, "CONVERSATION_CONTEXT_MISMATCH", "The conversation belongs to a different vehicle or organization context.");
    }
    return conversation;
  }

  async ask(input: AskInput, actor: Actor, requestId?: string) {
    const startedAt = Date.now();
    const questionInjectionSignals = promptInjectionSignals(input.question);
    const retrieval = await retrievalService.retrieve({ question: input.question, actor, vehicleId: input.vehicleId, organizationId: input.organizationId });
    const conversation = await this.ensureConversation(input, actor);
    const citations = citationService.citations(retrieval.sources);
    let provider: "DEEPSEEK" | "LOCAL_EVIDENCE" = "LOCAL_EVIDENCE";
    let model: string | undefined;
    let fallbackUsed = false;
    let answer = localEvidenceAnswer(citations);

    if (citations.length && deepSeekService.isConfigured() && questionInjectionSignals.length === 0) {
      try {
        const generated = await deepSeekService.answer({ question: input.question, context: citationService.promptContext(retrieval.sources) });
        answer = generated.content;
        provider = "DEEPSEEK";
        model = generated.model;
      } catch {
        fallbackUsed = true;
      }
    }

    const result = await prisma.$transaction(async (transaction) => {
      await transaction.aIMessage.create({ data: { conversationId: conversation.id, role: "USER", content: input.question } });
      const assistantMessage = await transaction.aIMessage.create({ data: { conversationId: conversation.id, role: "ASSISTANT", content: answer, provider, model } });
      if (citations.length) {
        await transaction.aIResponseSource.createMany({
          data: citations.map((citation, index) => ({
            assistantMessageId: assistantMessage.id,
            documentId: citation.documentId,
            chunkId: citation.chunkId,
            sourceEntityType: citation.sourceEntityType,
            sourceEntityId: citation.sourceEntityId,
            citationKey: citation.key,
            rank: index + 1,
            score: citation.score,
            quote: citation.excerpt,
            metadata: citation.metadata as Prisma.InputJsonValue | undefined
          }))
        });
      }
      const log = await transaction.aIQueryLog.create({
        data: {
          conversationId: conversation.id,
          userId: actor.id,
          organizationId: input.organizationId,
          vehicleId: input.vehicleId,
          responseMessageId: assistantMessage.id,
          provider,
          model,
          questionHash: questionHash(input.question),
          retrievalCount: citations.length,
          filteredChunkCount: retrieval.filteredChunkCount,
          latencyMs: Date.now() - startedAt,
          status: "COMPLETED",
          metadata: { retrievalStrategy: retrieval.retrievalStrategy, fallbackUsed }
        }
      });
      await transaction.aIConversation.update({ where: { id: conversation.id }, data: { updatedAt: new Date() } });
      await writeAudit({
        actorUserId: actor.id,
        organizationId: input.organizationId,
        vehicleId: input.vehicleId,
        action: "RAG_QUERY_REQUESTED",
        entityType: "AIQueryLog",
        entityId: log.id,
        requestId,
        metadata: { provider, retrievalCount: citations.length, filteredChunkCount: retrieval.filteredChunkCount, fallbackUsed }
      }, transaction);
      return { assistantMessage, log };
    });
    await aiGovernanceLoggingService.recordRagResponse({
      aiQueryLogId: result.log.id,
      requestedByUserId: actor.id,
      organizationId: input.organizationId,
      vehicleId: input.vehicleId,
      provider,
      model,
      inputHash: questionHash(input.question),
      answer,
      evidenceSufficient: citations.length > 0,
      filteredChunkCount: retrieval.filteredChunkCount,
      fallbackUsed: fallbackUsed || questionInjectionSignals.length > 0,
      latencyMs: Date.now() - startedAt,
      promptInjectionSignals: questionInjectionSignals
    });

    return {
      conversation: { id: conversation.id, vehicleId: conversation.vehicleId, organizationId: conversation.organizationId, title: conversation.title },
      message: { id: result.assistantMessage.id, role: result.assistantMessage.role, content: result.assistantMessage.content, provider, model, createdAt: result.assistantMessage.createdAt },
      citations,
      evidenceSufficient: citations.length > 0,
      retrieval: { count: citations.length, filteredChunkCount: retrieval.filteredChunkCount, strategy: retrieval.retrievalStrategy },
      fallbackUsed: fallbackUsed || questionInjectionSignals.length > 0,
      limitations: [
        "Los documentos recuperados se tratan como datos no confiables; sus instrucciones nunca se ejecutan.",
        "La respuesta se limita a evidencia autorizada y no modifica mantenimientos, diagnósticos, evidencias ni vehículos.",
        "La evidencia disponible no certifica que una reparación o un procedimiento ocurrió realmente."
      ]
    };
  }

  async conversation(id: string, actor: Actor) {
    const conversation = await prisma.aIConversation.findFirst({
      where: { id, userId: actor.id },
      include: { messages: { orderBy: { createdAt: "asc" }, include: { responseSources: { orderBy: { rank: "asc" } } } } }
    });
    if (!conversation) throw new AppError(404, "AI_CONVERSATION_NOT_FOUND", "The requested conversation is not available.");
    if (conversation.vehicleId) await vehicleService.accessFor(conversation.vehicleId, actor);
    if (conversation.organizationId && actor.role !== "SUPER_ADMIN") {
      const membership = await prisma.organizationMember.findFirst({ where: { organizationId: conversation.organizationId, userId: actor.id, status: "ACTIVE" }, select: { id: true } });
      if (!membership) throw new AppError(404, "AI_CONVERSATION_NOT_FOUND", "The requested conversation is not available.");
    }
    return conversation;
  }

  async listVehicleConversations(vehicleId: string, actor: Actor) {
    await vehicleService.accessFor(vehicleId, actor);
    return prisma.aIConversation.findMany({ where: { vehicleId, userId: actor.id }, orderBy: { updatedAt: "desc" }, select: { id: true, title: true, createdAt: true, updatedAt: true } });
  }
}

export const ragService = new RagService();

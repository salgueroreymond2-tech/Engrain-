import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { AIQueryLog, Prisma, PrismaClient } from "../../generated/prisma/client";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { vehicleService } from "../vehicles/vehicle.service";
import { documentIngestionService } from "../rag/document-ingestion.service";
import { agentOrchestratorService } from "./agent-orchestrator.service";
import { agentById, availableAgentsFor } from "./agent.catalog";
import type { AgentActor } from "./agent.tools";
import {
  contextualTaskFilter, contextualQuestions, digestContext, enqueueContextualTask,
  moduleAgents, taskMetadata, sealTaskMetadata, verifyContextualTask, type ContextualInput
} from "./contextual.queue";
import { persistPreventiveAlerts, preventiveOverview } from "./contextual.preventive";

const outputSchema = z.object({
  answer: z.string().max(8_000), provider: z.enum(["DEEPSEEK", "LOCAL_EVIDENCE"]), model: z.string().max(160).nullable(),
  evidenceSufficient: z.boolean(), humanReviewStatus: z.string().max(80),
  limitations: z.array(z.string().max(500)).max(12), sources: z.array(z.object({ key: z.string().max(24), title: z.string().max(300) })).max(30),
  totalTokens: z.number().int().nonnegative().nullable(), fallbackReason: z.string().max(80).nullable(), isSimulated: z.boolean(),
  reused: z.boolean().default(false), generatedAt: z.string().datetime().default(() => new Date().toISOString())
}).strict();
const json = (value: unknown): Prisma.InputJsonValue => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
const nowDay = (now: Date) => now.toISOString().slice(0, 10);
type Orchestrator = Pick<typeof agentOrchestratorService, "chat">;

export class ContextualAgentService {
  constructor(private readonly db: PrismaClient = prisma, private readonly orchestrator: Orchestrator = agentOrchestratorService) {}

  async authorize(input: ContextualInput, actor: AgentActor) {
    if (!moduleAgents[input.module].every((id) => availableAgentsFor(actor.role).some((agent) => agent.id === id))) throw new AppError(403, "FORBIDDEN", "El agente no está autorizado para este rol.");
    if (input.module === "workshop") {
      const membership = await this.db.organizationMember.findFirst({ where: { organizationId: input.organizationId, userId: actor.id, status: "ACTIVE", role: { in: ["WORKSHOP_ADMIN", "MECHANIC"] }, organization: { is: { type: "WORKSHOP", isActive: true } } }, select: { id: true } });
      const organization = actor.role === "SUPER_ADMIN" ? await this.db.organization.findFirst({ where: { id: input.organizationId, type: "WORKSHOP", isActive: true }, select: { id: true } }) : null;
      if (!membership && !organization) throw new AppError(404, "ORGANIZATION_NOT_FOUND", "El taller no está disponible.");
    } else await vehicleService.accessFor(input.vehicleId!, actor);
  }

  async inspect(input: ContextualInput, actor: AgentActor) {
    await this.authorize(input, actor);
    const now = new Date();
    const preventive = input.vehicleId && ["garage", "maintenance"].includes(input.module) ? await preventiveOverview(this.db, input.vehicleId, now) : undefined;
    if (preventive) await persistPreventiveAlerts(this.db, input.vehicleId!, preventive);
    if (!env.AI_CONTEXTUAL_ENABLED) return { enabled: false, task: null, preventive: this.publicPreventive(preventive) };
    const revision = await this.revision(input, now, actor);
    const cached = await this.db.aIQueryLog.findFirst({ where: { userId: actor.id, status: "COMPLETED",
      vehicleId: input.vehicleId ?? null, organizationId: input.organizationId ?? null,
      AND: [contextualTaskFilter, { metadata: { path: ["observedRevision"], equals: revision } }, { metadata: { path: ["agentId"], equals: moduleAgents[input.module][0] } }]
    }, orderBy: { createdAt: "desc" } });
    if (cached) {
      await this.authorizeStoredSources(cached, actor);
      return { enabled: true, task: this.serialize(cached), preventive: this.publicPreventive(preventive) };
    }
    const task = await enqueueContextualTask(this.db, { ...input, actor, revision, trigger: "CONTEXT_OPENED", now });
    return { enabled: true, task: this.serialize(task), preventive: this.publicPreventive(preventive) };
  }

  private publicPreventive(value: Awaited<ReturnType<typeof preventiveOverview>> | undefined) {
    return value ? { ...value, items: value.items.map(({ createdByUserId: _creator, ...item }) => item) } : undefined;
  }

  private async revision(input: ContextualInput, now: Date, actor: AgentActor) {
    const scope = input.vehicleId ? { vehicleId: input.vehicleId } : { organizationId: input.organizationId };
    const [events, maintenance, orders, documents, schedules, vehicle, model, evidence, scans, studies, memberships] = await Promise.all([
      this.db.vehicleEvent.aggregate({ where: scope, _max: { createdAt: true }, _count: true }),
      this.db.maintenanceRecord.aggregate({ where: scope, _max: { updatedAt: true }, _count: true }),
      this.db.workOrder.aggregate({ where: scope, _max: { updatedAt: true }, _count: true }),
      this.db.knowledgeDocument.aggregate({ where: { OR: [scope, { scope: "PLATFORM" }] }, _max: { updatedAt: true }, _count: true }),
      input.vehicleId ? this.db.maintenanceSchedule.aggregate({ where: { vehicleId: input.vehicleId }, _max: { updatedAt: true }, _count: true }) : null,
      input.vehicleId ? this.db.vehicle.findUnique({ where: { id: input.vehicleId }, select: { updatedAt: true } }) : null,
      this.db.aIModelRegistry.findMany({ where: { provider: "DEEPSEEK", modelIdentifier: { in: [env.DEEPSEEK_MODEL, env.DEEPSEEK_ADVANCED_MODEL] } }, orderBy: { id: "asc" }, select: { modelIdentifier: true, version: true, updatedAt: true, status: true } }),
      input.vehicleId ? this.db.serviceEvidence.aggregate({ where: { vehicleId: input.vehicleId }, _max: { createdAt: true }, _count: true }) : null,
      this.db.diagnosticScan.aggregate({ where: scope, _max: { createdAt: true }, _count: true }),
      input.vehicleId ? this.db.vehicleStudy.aggregate({ where: { vehicleId: input.vehicleId }, _max: { updatedAt: true }, _count: true }) : null,
      this.db.organizationMember.findMany({ where: { userId: actor.id, status: "ACTIVE" }, select: { organizationId: true, role: true }, orderBy: { organizationId: "asc" } })
    ]);
    return digestContext({ routingPolicy: "contextual-standard-v1", events, maintenance, orders, documents, schedules, vehicle, model, evidence, scans, studies, memberships, role: actor.role,
      day: ["garage", "maintenance", "workshop"].includes(input.module) ? nowDay(now) : undefined,
      privacyApproved: env.DEEPSEEK_EXTERNAL_DATA_MINIMIZATION_APPROVED, providerConfigured: Boolean(env.DEEPSEEK_API_KEY), modelId: env.DEEPSEEK_MODEL });
  }

  private async authorizeStoredSources(task: AIQueryLog, actor: AgentActor) {
    if (task.status !== "COMPLETED") return;
    const metadata = taskMetadata(task.metadata);
    let ids = metadata.sourceDocumentIds;
    if (!ids) {
      const query = await this.db.aIQueryLog.findFirst({ where: { userId: actor.id, metadata: { path: ["contextualTaskId"], equals: task.id } },
        select: { responseMessage: { select: { responseSources: { select: { documentId: true } } } } } });
      ids = [...new Set(query?.responseMessage?.responseSources.flatMap((source) => source.documentId ? [source.documentId] : []) ?? [])];
    }
    for (const id of ids) {
      const document = await documentIngestionService.getDocument(id, actor);
      if (document.status !== "READY") throw new AppError(404, "AI_TASK_SOURCE_UNAVAILABLE", "Una fuente del análisis ya no está disponible.");
    }
    return ids;
  }

  private serialize(task: AIQueryLog) {
    if (!verifyContextualTask(task)) throw new AppError(404, "AI_TASK_UNAVAILABLE", "El análisis no está disponible.");
    const metadata = taskMetadata(task.metadata);
    const result = outputSchema.safeParse(metadata.result);
    return { id: task.id, catalogId: agentById(metadata.agentId).catalogId, agentId: metadata.agentId,
      module: metadata.module, trigger: metadata.trigger, status: task.status, attempts: metadata.attempts,
      createdAt: task.createdAt.toISOString(), errorCode: task.errorCode, nextAttemptAt: metadata.nextAttemptAt,
      result: result.success ? result.data : null };
  }

  async getTask(id: string, actor: AgentActor) {
    const task = await this.db.aIQueryLog.findFirst({ where: { id, userId: actor.id, AND: [contextualTaskFilter] } });
    if (!task) throw new AppError(404, "AI_TASK_NOT_FOUND", "El análisis no está disponible.");
    if (!verifyContextualTask(task)) throw new AppError(404, "AI_TASK_UNAVAILABLE", "El análisis no está disponible.");
    const metadata = taskMetadata(task.metadata);
    await this.authorize({ module: metadata.module, ...(task.vehicleId ? { vehicleId: task.vehicleId } : {}), ...(task.organizationId ? { organizationId: task.organizationId } : {}) }, actor);
    await this.authorizeStoredSources(task, actor);
    return this.serialize(task);
  }

  async activity(actor: AgentActor) {
    const rows = await this.db.aIQueryLog.findMany({ where: { AND: [contextualTaskFilter], ...(actor.role === "SUPER_ADMIN" ? {} : { userId: actor.id }) }, orderBy: { createdAt: "desc" }, take: 60 });
    const items = [];
    for (const task of rows) {
      if (!verifyContextualTask(task)) continue;
      const metadata = taskMetadata(task.metadata);
      if (actor.role !== "SUPER_ADMIN") {
        try { await this.authorize({ module: metadata.module, vehicleId: task.vehicleId ?? undefined, organizationId: task.organizationId ?? undefined }, actor); } catch { continue; }
      }
      // Activity is metadata only, including for SUPER_ADMIN. Answers remain scoped to their requester.
      const result = outputSchema.safeParse(metadata.result);
      items.push({ id: task.id, catalogId: agentById(metadata.agentId).catalogId, module: metadata.module, trigger: metadata.trigger,
        status: task.status, attempts: metadata.attempts, createdAt: task.createdAt, errorCode: task.errorCode,
        provider: result.success ? result.data.provider : null, totalTokens: result.success ? result.data.totalTokens : null, reused: result.success ? result.data.reused : false });
    }
    if (actor.role === "SUPER_ADMIN") await this.db.auditLog.create({ data: { actorUserId: actor.id, action: "AI_ANALYSIS_REQUESTED", entityType: "AIContextualActivity", entityId: randomUUID(), metadata: { count: items.length } } });
    return { items, dailyTaskLimit: env.AI_CONTEXTUAL_DAILY_LIMIT, pricesConfigured: false };
  }

  /** Atomic claim and per-user reservation; never hold a transaction during a provider call. */
  private async claim(task: AIQueryLog, now: Date) {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`ai-contextual:${task.userId}`}))::text`;
      const current = await tx.aIQueryLog.findUnique({ where: { id: task.id } });
      if (!current || !["PENDING", "PROCESSING"].includes(current.status)) return null;
      if (!verifyContextualTask(current)) {
        await tx.aIQueryLog.update({ where: { id: task.id }, data: { status: "FAILED", errorCode: "AI_TASK_SIGNATURE_INVALID" } });
        await tx.auditLog.create({ data: { action: "AI_ANALYSIS_REQUESTED", entityType: "AIContextualTaskRejected", entityId: digestContext(task.id), metadata: { errorCode: "AI_TASK_SIGNATURE_INVALID" } } });
        return null;
      }
      const metadata = taskMetadata(current.metadata);
      if ((current.status === "PROCESSING" && metadata.leaseUntil && metadata.leaseUntil > now.toISOString()) || metadata.nextAttemptAt > now.toISOString()) return null;
      if (metadata.attempts >= 3) {
        await tx.aIQueryLog.update({ where: { id: task.id }, data: { status: "FAILED", errorCode: "AI_TASK_RETRY_LIMIT" } });
        return null;
      }
      const inFlight = await tx.aIQueryLog.findFirst({ where: { userId: task.userId, id: { not: task.id }, vehicleId: task.vehicleId, organizationId: task.organizationId,
        status: "PROCESSING", AND: [contextualTaskFilter, { metadata: { path: ["agentId"], equals: metadata.agentId } }, { metadata: { path: ["leaseUntil"], gt: now.toISOString() } }] } });
      if (inFlight && verifyContextualTask(inFlight)) return null;
      const reserved = await tx.aIQueryLog.findMany({ where: { userId: task.userId, AND: [contextualTaskFilter], metadata: { path: ["budgetDay"], equals: nowDay(now) } }, select: { id: true, userId: true, vehicleId: true, organizationId: true, metadata: true } });
      const reservations = reserved.reduce((total, row) => total + (verifyContextualTask(row) ? taskMetadata(row.metadata).budgetAttempts ?? 1 : 0), 0);
      if (reservations >= env.AI_CONTEXTUAL_DAILY_LIMIT) {
        const nextDay = new Date(now); nextDay.setUTCDate(nextDay.getUTCDate() + 1); nextDay.setUTCHours(0, 0, 0, 0);
        await tx.aIQueryLog.update({ where: { id: task.id }, data: { status: "PENDING", errorCode: "AI_DAILY_BUDGET_REACHED", metadata: json(sealTaskMetadata(current, { ...metadata, nextAttemptAt: nextDay.toISOString() })) } });
        return null;
      }
      const leaseToken = randomUUID();
      const next = { ...metadata, leaseToken, leaseUntil: new Date(now.getTime() + env.AI_AGENT_MAX_MODEL_CALLS * env.DEEPSEEK_REQUEST_TIMEOUT_MS + 120_000).toISOString(), attempts: metadata.attempts + 1, budgetDay: nowDay(now), budgetAttempts: metadata.budgetDay === nowDay(now) ? (metadata.budgetAttempts ?? 1) + 1 : 1 };
      await tx.aIQueryLog.update({ where: { id: task.id }, data: { status: "PROCESSING", metadata: json(sealTaskMetadata(current, next)) } });
      return { ...current, metadata: next };
    });
  }

  async processPending(now = new Date()) {
    const tasks = await this.db.aIQueryLog.findMany({ where: { AND: [contextualTaskFilter],
      OR: [{ status: "PENDING", metadata: { path: ["nextAttemptAt"], lte: now.toISOString() } }, { status: "PROCESSING", metadata: { path: ["leaseUntil"], lte: now.toISOString() } }] },
      orderBy: { createdAt: "asc" }, take: 3 });
    for (const task of tasks) {
      const claimed = await this.claim(task, now);
      if (!claimed) continue;
      const metadata = claimed.metadata;
      try {
        const user = await this.db.user.findUnique({ where: { id: task.userId }, select: { id: true, role: true, isActive: true } });
        if (!user?.isActive) throw new AppError(403, "AI_TASK_ACCESS_REVOKED", "La cuenta no está activa.");
        const context = { module: metadata.module, vehicleId: task.vehicleId ?? undefined, organizationId: task.organizationId ?? undefined };
        await this.authorize(context, user);
        const observedRevision = await this.revision(context, new Date(), user);
        const vehicle = task.vehicleId ? await this.db.vehicle.findUnique({ where: { id: task.vehicleId }, select: { isSimulated: true, status: true } }) : null;
        if (vehicle?.status === "ARCHIVED") throw new AppError(404, "VEHICLE_ARCHIVED", "El vehículo está archivado.");
        let missingPreventiveData: string | undefined;
        if (task.vehicleId && metadata.agentId === "maintenance") {
          const overview = await preventiveOverview(this.db, task.vehicleId, now);
          await persistPreventiveAlerts(this.db, task.vehicleId, overview);
          if (!overview.items.length || overview.items.every((item) => item.status === "UNKNOWN")) {
            missingPreventiveData = [...overview.missingData, ...overview.items.map((item) => item.reason)].join(" ") || "Configurá un intervalo con su fuente y una lectura válida de kilometraje para revisar próximos servicios.";
          }
        }
        // Recover the already committed provider result if the worker stopped before marking its task complete.
        const equivalent = await this.db.aIQueryLog.findFirst({ where: { userId: user.id, vehicleId: task.vehicleId, organizationId: task.organizationId, status: "COMPLETED",
          AND: [contextualTaskFilter, { metadata: { path: ["agentId"], equals: metadata.agentId } }, { metadata: { path: ["observedRevision"], equals: observedRevision } }] }, orderBy: { createdAt: "desc" } });
        const equivalentOutput = equivalent && verifyContextualTask(equivalent) ? outputSchema.safeParse(taskMetadata(equivalent.metadata).result) : null;
        const previous = await this.db.aIQueryLog.findFirst({ where: { userId: user.id, status: "COMPLETED", metadata: { path: ["contextualTaskId"], equals: task.id } }, include: { responseMessage: { include: { responseSources: true } } } });
        let providerPipelineCalled = false;
        let sourceDocumentIds: string[] = [];
        let output: z.infer<typeof outputSchema>;
        if (missingPreventiveData) {
          output = outputSchema.parse({ answer: missingPreventiveData, provider: "LOCAL_EVIDENCE", model: null,
            evidenceSufficient: false, humanReviewStatus: "NOT_REQUIRED", limitations: ["No se llamó a DeepSeek porque faltan datos para un análisis preventivo sustentado."],
            sources: [], totalTokens: null, fallbackReason: "INSUFFICIENT_PREVENTIVE_DATA", isSimulated: vehicle?.isSimulated ?? false });
        } else if (equivalent && equivalentOutput?.success) {
          const documentIds = await this.authorizeStoredSources(equivalent, user);
          output = { ...equivalentOutput.data, reused: true, totalTokens: null };
          sourceDocumentIds = documentIds ?? [];
        } else if (previous?.responseMessage) {
          const details = previous.metadata as Record<string, unknown>;
          output = outputSchema.parse({ answer: previous.responseMessage.content, provider: previous.provider, model: previous.model,
            evidenceSufficient: false, humanReviewStatus: details.humanReviewStatus ?? "PENDING_HUMAN_REVIEW",
            limitations: ["Resultado recuperado de una ejecución ya registrada; no se repitió la consulta al proveedor."],
            sources: previous.responseMessage.responseSources.map((source) => ({ key: source.citationKey, title: "Fuente autorizada registrada" })),
            totalTokens: (details.usage as { totalTokens?: number } | undefined)?.totalTokens ?? null,
            fallbackReason: details.providerErrorCode ?? null, isSimulated: vehicle?.isSimulated ?? false, reused: true, generatedAt: (previous.createdAt ?? task.createdAt).toISOString() });
          sourceDocumentIds = previous.responseMessage.responseSources.flatMap((source) => source.documentId ? [source.documentId] : []);
        } else {
          providerPipelineCalled = true;
          const answer = await this.orchestrator.chat({ agentId: metadata.agentId, question: contextualQuestions[metadata.agentId], vehicleId: task.vehicleId ?? undefined, organizationId: task.organizationId ?? undefined, stream: false }, user, task.id.slice(4), task.id);
          if (["NO_CREDENTIALS", "AI_PRIVACY_GUARD", "AI_MODEL_NOT_APPROVED", "AI_RAG_NO_AUTHORIZED_SOURCES"].includes(answer.execution.providerErrorCode ?? answer.execution.fallbackReason ?? "")) providerPipelineCalled = false;
          output = outputSchema.parse({ answer: answer.message.content, provider: answer.execution.provider, model: answer.execution.model,
            evidenceSufficient: answer.evidenceSufficient, humanReviewStatus: answer.humanReviewStatus,
            limitations: answer.limitations, sources: answer.citations.map((source) => ({ key: source.key, title: (source.title ?? "Fuente autorizada").slice(0, 300) })),
            totalTokens: answer.execution.usage.totalTokens ?? null, fallbackReason: answer.execution.providerErrorCode ?? answer.execution.fallbackReason,
            isSimulated: vehicle?.isSimulated ?? false });
          sourceDocumentIds = answer.citations.flatMap((source) => source.documentId ? [source.documentId] : []);
        }
        // Recheck after the remote call; suspended users or revoked grants cannot receive a cached result.
        const fresh = await this.db.user.findUnique({ where: { id: user.id }, select: { id: true, role: true, isActive: true } });
        if (!fresh?.isActive) throw new AppError(403, "AI_TASK_ACCESS_REVOKED", "La cuenta ya no está activa.");
        await this.authorize(context, fresh);
        await this.db.aIQueryLog.updateMany({ where: { id: task.id, status: "PROCESSING", metadata: { path: ["leaseToken"], equals: metadata.leaseToken } }, data: {
          status: "COMPLETED", errorCode: output.fallbackReason, metadata: json(sealTaskMetadata(task, { ...metadata, observedRevision, sourceDocumentIds,
            budgetAttempts: providerPipelineCalled ? metadata.budgetAttempts : Math.max(0, (metadata.budgetAttempts ?? 1) - 1), result: json(output) }))
        }});
      } catch (error) {
        const permanent = error instanceof AppError && [401, 403, 404, 422].includes(error.statusCode);
        const failed = permanent || metadata.attempts >= 3;
        await this.db.aIQueryLog.updateMany({ where: { id: task.id, status: "PROCESSING", metadata: { path: ["leaseToken"], equals: metadata.leaseToken } }, data: {
          status: failed ? "FAILED" : "PENDING", errorCode: permanent ? "AI_TASK_ACCESS_REVOKED" : "AI_CONTEXTUAL_EXECUTION_FAILED",
          metadata: json(sealTaskMetadata(task, { ...metadata, nextAttemptAt: new Date(now.getTime() + metadata.attempts * 60_000).toISOString() }))
        }});
      }
    }
    return tasks.length;
  }

  /** Authorized purpose: only active opted-in reminder plans; no unrestricted vehicle enumeration. */
  async schedulePreventive(now = new Date()) {
    const lastScan = await this.db.auditLog.findFirst({ where: { entityType: "AI_PREVENTIVE_SCAN" }, orderBy: { createdAt: "desc" }, select: { metadata: true } });
    const nextCursor = (lastScan?.metadata as { nextCursor?: string } | null)?.nextCursor;
    const schedules = await this.db.maintenanceSchedule.findMany({ where: { status: "ACTIVE", reminderEnabled: true, reminderConsentAt: { not: null }, createdBy: { isActive: true }, vehicle: { isSimulated: false, status: "ACTIVE" }, ...(nextCursor ? { id: { gt: nextCursor } } : {}) }, orderBy: { id: "asc" }, take: 200 });
    let errors = 0;
    for (const schedule of schedules) {
      try {
      const owner = await this.db.vehicleOwnership.findFirst({ where: { vehicleId: schedule.vehicleId, userId: schedule.createdByUserId, isCurrent: true }, select: { userId: true } });
      if (!owner?.userId) continue;
      const overview = await preventiveOverview(this.db, schedule.vehicleId, now);
      await persistPreventiveAlerts(this.db, schedule.vehicleId, overview);
      const candidate = overview.items.find((item) => item.scheduleId === schedule.id);
      if (!candidate || !["UPCOMING", "OVERDUE"].includes(candidate.status)) continue;
      const actor = await this.db.user.findUnique({ where: { id: owner.userId }, select: { id: true, role: true, isActive: true } });
      if (!actor?.isActive) continue;
      await enqueueContextualTask(this.db, { module: "maintenance", vehicleId: schedule.vehicleId, actor, trigger: "MAINTENANCE_DUE",
        revision: digestContext([schedule.id, schedule.updatedAt, overview.currentMileageKm, nowDay(now)]), now });
      } catch { errors += 1; }
    }
    await this.db.auditLog.create({ data: { action: "CREATE", entityType: "AI_PREVENTIVE_SCAN", entityId: randomUUID(),
      metadata: { scanned: schedules.length, errors, nextCursor: schedules.length === 200 ? schedules[schedules.length - 1].id : null } } });
    return { scanned: schedules.length, truncated: schedules.length === 200 };
  }
}

export const contextualAgentService = new ContextualAgentService();

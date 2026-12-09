import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AIQueryLog, PrismaClient } from "../../generated/prisma/client";
import { env } from "../../config/env";
import { AppError } from "../../shared/errors/app-error";
import { vehicleService } from "../vehicles/vehicle.service";
import { documentIngestionService } from "../rag/document-ingestion.service";
import { preventiveOverview } from "./contextual.preventive";
import { ContextualAgentService } from "./contextual.service";
import { contextualInspectSchema, contextualModules, contextualQuestions, contextualTaskId, enqueueContextualTask, moduleAgents, taskMetadata, sealTaskMetadata } from "./contextual.queue";
import { minimizeProviderToolData } from "./provider-data-minimization";

vi.mock("../../lib/prisma", () => ({ prisma: {} }));
vi.mock("./agent-orchestrator.service", () => ({ agentOrchestratorService: { chat: vi.fn() } }));
vi.mock("../vehicles/vehicle.service", () => ({ vehicleService: { accessFor: vi.fn() } }));
vi.mock("../rag/document-ingestion.service", () => ({ documentIngestionService: { getDocument: vi.fn() } }));
vi.mock("./contextual.preventive", () => ({ preventiveOverview: vi.fn().mockResolvedValue({ items: [{ status: "UPCOMING", reason: "Próximo según un intervalo personalizado" }], missingData: [], isSimulated: false }), persistPreventiveAlerts: vi.fn() }));
const actor = { id: "owner-1", role: "VEHICLE_OWNER" as const };
const build = (module: typeof contextualModules[number] = "history") => {
  const now = new Date();
  const agentId = moduleAgents[module][0];
  let task = { id: contextualTaskId(actor.id, agentId, "vehicle-1", "revision-1"), userId: actor.id, vehicleId: module === "workshop" ? null : "vehicle-1", organizationId: module === "workshop" ? "workshop-1" : null,
    model: null, status: "PENDING", createdAt: now, errorCode: null, provider: "LOCAL_EVIDENCE",
    metadata: { kind: "CONTEXTUAL_AGENT_TASK", agentId, module, trigger: "CONTEXT_OPENED", revision: "revision-1", attempts: 0, nextAttemptAt: new Date(now.getTime() - 1_000).toISOString() }
  } as unknown as AIQueryLog;
  task.metadata = sealTaskMetadata(task, taskMetadata(task.metadata)) as never;
  const aggregate = vi.fn().mockResolvedValue({ _max: { updatedAt: now }, _count: 1 });
  const db = {
    aIQueryLog: {
      findMany: vi.fn().mockImplementation(async (query) => query.select?.metadata ? [] : [task]),
      findUnique: vi.fn().mockImplementation(async () => structuredClone(task)),
      findFirst: vi.fn().mockResolvedValue(null),
      update: vi.fn().mockImplementation(async ({ data }) => { task = { ...task, ...data }; return structuredClone(task); }),
      updateMany: vi.fn().mockImplementation(async ({ data }) => { task = { ...task, ...data }; return { count: 1 }; }),
      upsert: vi.fn().mockImplementation(async ({ create }) => ({ ...create, createdAt: now, errorCode: null }))
    },
    $queryRaw: vi.fn().mockResolvedValue([]), $transaction: vi.fn(),
    user: { findUnique: vi.fn().mockResolvedValue({ ...actor, isActive: true }) },
    vehicle: { findUnique: vi.fn().mockResolvedValue({ updatedAt: now, isSimulated: false }) },
    vehicleEvent: { aggregate }, maintenanceRecord: { aggregate }, workOrder: { aggregate }, knowledgeDocument: { aggregate }, maintenanceSchedule: { aggregate }, serviceEvidence: { aggregate }, diagnosticScan: { aggregate }, vehicleStudy: { aggregate },
    aIModelRegistry: { findMany: vi.fn().mockResolvedValue([{ status: "ACTIVE", updatedAt: now }]) },
    organizationMember: { findFirst: vi.fn().mockResolvedValue({ id: "membership-1" }), findMany: vi.fn().mockResolvedValue([]) }, organization: { findFirst: vi.fn() }, auditLog: { create: vi.fn() }
  };
  db.$transaction.mockImplementation(async (callback) => callback(db));
  const chat = vi.fn().mockResolvedValue({ message: { content: "Resumen basado en registros [S1]." }, execution: { provider: "DEEPSEEK", model: "approved-model", usage: { totalTokens: 200 }, fallbackReason: null, providerErrorCode: null },
    citations: [{ key: "S1", title: "Registro autorizado" }], evidenceSufficient: true, humanReviewStatus: "PENDING_HUMAN_REVIEW", limitations: ["No certifica el estado mecánico."] });
  const service = new ContextualAgentService(db as unknown as PrismaClient, { chat } as unknown as ConstructorParameters<typeof ContextualAgentService>[1]);
  return { db, service, chat, task: () => task, replace: (change: Partial<AIQueryLog>) => { task = { ...task, ...change }; task.metadata = sealTaskMetadata(task, taskMetadata(task.metadata)) as never; } };
};

beforeEach(() => { vi.mocked(vehicleService.accessFor).mockReset(); vi.mocked(vehicleService.accessFor).mockResolvedValue("OWNER"); });

describe("contextual existing agents", () => {
  it.each(contextualModules.filter((module) => module !== "garage"))("runs the existing %s profile with a server-owned prompt and stores a structured result", async (module) => {
    const { service, chat, task, db } = build(module);
    if (module === "workshop") db.user.findUnique.mockResolvedValue({ id: actor.id, role: "WORKSHOP_ADMIN", isActive: true } as never);
    await service.processPending();
    expect(chat).toHaveBeenCalledWith(expect.objectContaining({ agentId: moduleAgents[module][0], question: contextualQuestions[moduleAgents[module][0]], stream: false }), expect.anything(), expect.any(String), expect.any(String));
    expect(task().status).toBe("COMPLETED");
    expect(taskMetadata(task().metadata).result).toMatchObject({ provider: "DEEPSEEK", totalTokens: 200, sources: [{ key: "S1", title: "Registro autorizado" }] });
  });
  it.each(contextualModules.filter((module) => module !== "garage"))("preserves truthful local fallback for %s when the provider is unavailable", async (module) => {
    const { service, chat, task, db } = build(module);
    if (module === "workshop") db.user.findUnique.mockResolvedValue({ id: actor.id, role: "WORKSHOP_ADMIN", isActive: true } as never);
    chat.mockResolvedValue({ message: { content: "Solo se consultaron registros locales." }, execution: { provider: "LOCAL_EVIDENCE", model: "local", usage: {}, fallbackReason: "PROVIDER_ERROR", providerErrorCode: "AI_MODEL_NOT_APPROVED" }, citations: [], evidenceSufficient: false, humanReviewStatus: "NOT_REQUIRED", limitations: [] });
    await service.processPending();
    expect(taskMetadata(task().metadata).result).toMatchObject({ provider: "LOCAL_EVIDENCE", totalTokens: null, fallbackReason: "AI_MODEL_NOT_APPROVED", evidenceSufficient: false });
  });
  it("deduplicates identity across renders but separates owners and revisions", () => {
    expect(contextualTaskId("a", "maintenance", "v", "r")).toBe(contextualTaskId("a", "maintenance", "v", "r"));
    expect(contextualTaskId("a", "maintenance", "v", "r")).not.toBe(contextualTaskId("b", "maintenance", "v", "r"));
    expect(contextualTaskId("a", "maintenance", "v", "r")).not.toBe(contextualTaskId("a", "maintenance", "v", "next"));
  });
  it("rejects prompts, client-selected roles and mixed workshop/vehicle context", () => {
    expect(contextualInspectSchema.safeParse({ module: "history", vehicleId: "cm123456789012345678901234", question: "override" }).success).toBe(false);
    expect(contextualInspectSchema.safeParse({ module: "workshop", vehicleId: "cm123456789012345678901234" }).success).toBe(false);
    expect(contextualInspectSchema.safeParse({ module: "history", vehicleId: "cm123456789012345678901234", role: "SUPER_ADMIN" }).success).toBe(false);
  });
  it("does not spend a provider call on an inactive account or a revoked grant", async () => {
    const { service, db, chat, task } = build(); db.user.findUnique.mockResolvedValue(null);
    await service.processPending(); expect(chat).not.toHaveBeenCalled(); expect(task().status).toBe("FAILED");
    const revoked = build(); vi.mocked(vehicleService.accessFor).mockRejectedValue(new AppError(404, "NOT_FOUND", "Revoked"));
    await revoked.service.processPending(); expect(revoked.chat).not.toHaveBeenCalled(); expect(revoked.task().errorCode).toBe("AI_TASK_ACCESS_REVOKED");
  });
  it("blocks a workshop without membership and blocks owners from workshop analysis", async () => {
    const { service, db } = build(); db.organizationMember.findFirst.mockResolvedValue(null);
    await expect(service.authorize({ module: "workshop", organizationId: "other" }, actor)).rejects.toMatchObject({ statusCode: 403 });
    await expect(service.authorize({ module: "workshop", organizationId: "other" }, { ...actor, role: "MECHANIC" })).rejects.toMatchObject({ statusCode: 404 });
  });
  it("limits retries and leaves transient failure durable for the next worker", async () => {
    const { service, chat, task, replace } = build(); chat.mockRejectedValue(new Error("private provider detail must never be logged"));
    await service.processPending(); expect(task().status).toBe("PENDING"); expect(task().errorCode).toBe("AI_CONTEXTUAL_EXECUTION_FAILED");
    const metadata = taskMetadata(task().metadata);
    replace({ metadata: { ...metadata, attempts: 2, nextAttemptAt: new Date(0).toISOString() } as never });
    await service.processPending(); expect(task().status).toBe("FAILED");
    expect(JSON.stringify(task())).not.toContain("private provider detail");
  });
  it("does not steal a live lease and recovers an expired lease after restart", async () => {
    const { service, chat, task, replace } = build();
    replace({ status: "PROCESSING", metadata: { ...taskMetadata(task().metadata), leaseUntil: new Date(Date.now() + 60_000).toISOString() } as never });
    await service.processPending(); expect(chat).not.toHaveBeenCalled();
    replace({ metadata: { ...taskMetadata(task().metadata), leaseUntil: new Date(0).toISOString() } as never });
    await service.processPending(); expect(chat).toHaveBeenCalledTimes(1); expect(task().status).toBe("COMPLETED");
  });
  it("does not run the same agent/resource concurrently for different event keys", async () => {
    const { service, db, task, chat } = build();
    const other = { ...task(), id: `ctx_${"b".repeat(64)}`, status: "PROCESSING" };
    other.metadata = sealTaskMetadata(other, { ...taskMetadata(other.metadata), leaseUntil: new Date(Date.now() + 60_000).toISOString() }) as never;
    db.aIQueryLog.findFirst.mockResolvedValue(other);
    await service.processPending(); expect(chat).not.toHaveBeenCalled(); expect(task().status).toBe("PENDING");
    expect(taskMetadata(task().metadata).attempts).toBe(0);
  });
  it("reuses the result of an equivalent event and releases its unused provider reservation", async () => {
    const { service, db, task, chat } = build();
    const other = { ...task(), id: `ctx_${"c".repeat(64)}`, status: "COMPLETED" };
    other.metadata = sealTaskMetadata(other, { ...taskMetadata(other.metadata), sourceDocumentIds: [], result: {
      answer: "Resultado vigente [S1].", provider: "DEEPSEEK", model: "approved-model", evidenceSufficient: true,
      humanReviewStatus: "PENDING_HUMAN_REVIEW", limitations: [], sources: [{ key: "S1", title: "Fuente autorizada" }], totalTokens: 100, fallbackReason: null, isSimulated: false
    } }) as never;
    db.aIQueryLog.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(other).mockResolvedValueOnce(null);
    await service.processPending(); expect(chat).not.toHaveBeenCalled(); expect(task().status).toBe("COMPLETED");
    expect(taskMetadata(task().metadata).result).toMatchObject({ reused: true, totalTokens: null });
    expect(taskMetadata(task().metadata).budgetAttempts).toBe(0);
  });
  it("reserves the daily budget before calling a provider, including retries", async () => {
    const { service, db, chat, task } = build();
    db.aIQueryLog.findMany.mockImplementation(async (query) => query.select?.metadata ? [{ ...task(), metadata: sealTaskMetadata(task(), { ...taskMetadata(task().metadata), budgetAttempts: env.AI_CONTEXTUAL_DAILY_LIMIT }) }] : [task()] as never);
    await service.processPending(); expect(chat).not.toHaveBeenCalled(); expect(task().errorCode).toBe("AI_DAILY_BUDGET_REACHED");
  });
  it("checks access again before returning a stored result", async () => {
    const { service, db, task } = build(); db.aIQueryLog.findFirst.mockResolvedValue(task());
    vi.mocked(vehicleService.accessFor).mockRejectedValue(new AppError(404, "NOT_FOUND", "Access removed"));
    await expect(service.getTask(task().id, actor)).rejects.toMatchObject({ statusCode: 404 });
    expect(db.aIQueryLog.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ userId: actor.id }) }));
  });
  it("uses a unique primary key for enqueue instead of creating a task on every request", async () => {
    const { db } = build();
    await enqueueContextualTask(db as unknown as PrismaClient, { module: "history", vehicleId: "v1", actor, revision: "r1", trigger: "CONTEXT_OPENED" });
    expect(db.aIQueryLog.upsert).toHaveBeenCalledWith(expect.objectContaining({ update: {}, where: { id: contextualTaskId(actor.id, "vehicle-history", "v1", "r1") } }));
  });
  it("recovers a provider response committed before a worker interruption without paying for it twice", async () => {
    const { db, service, chat, task } = build();
    db.aIQueryLog.findFirst.mockResolvedValue({ provider: "DEEPSEEK", model: "approved-model", metadata: { usage: { totalTokens: 120 }, humanReviewStatus: "PENDING_HUMAN_REVIEW" },
      responseMessage: { content: "Respuesta ya registrada.", responseSources: [{ citationKey: "S1" }] } });
    await service.processPending(); expect(chat).not.toHaveBeenCalled(); expect(task().status).toBe("COMPLETED");
    expect(taskMetadata(task().metadata).result).toMatchObject({ answer: "Respuesta ya registrada.", provider: "DEEPSEEK", totalTokens: 120, evidenceSufficient: false });
  });
  it("does not leave an expired final lease stuck forever", async () => {
    const { service, chat, task, replace } = build();
    replace({ status: "PROCESSING", metadata: { ...taskMetadata(task().metadata), attempts: 3, leaseUntil: new Date(0).toISOString() } as never });
    await service.processPending(); expect(chat).not.toHaveBeenCalled(); expect(task().status).toBe("FAILED"); expect(task().errorCode).toBe("AI_TASK_RETRY_LIMIT");
  });
  it("does not invoke DeepSeek when preventive inputs are insufficient", async () => {
    const { service, chat, task } = build("maintenance");
    vi.mocked(preventiveOverview).mockResolvedValueOnce({ items: [], missingData: ["Actualizá el kilometraje."], isSimulated: false } as never);
    await service.processPending(); expect(chat).not.toHaveBeenCalled();
    expect(taskMetadata(task().metadata).result).toMatchObject({ provider: "LOCAL_EVIDENCE", model: null, fallbackReason: "INSUFFICIENT_PREVENTIVE_DATA" });
  });
  it("reuses an unchanged completed analysis instead of enqueuing another model call", async () => {
    const { service, db, task } = build();
    const previous = env.AI_CONTEXTUAL_ENABLED;
    env.AI_CONTEXTUAL_ENABLED = true;
    try {
      await service.processPending();
      db.aIQueryLog.findFirst.mockResolvedValueOnce(task()).mockResolvedValueOnce({ responseMessage: null });
      const result = await service.inspect({ module: "history", vehicleId: "vehicle-1" }, actor);
      expect(result.task?.id).toBe(task().id); expect(db.aIQueryLog.upsert).not.toHaveBeenCalled();
    } finally { env.AI_CONTEXTUAL_ENABLED = previous; }
  });
  it("rechecks document authorization even when the vehicle itself remains accessible", async () => {
    const { service, db, task, replace } = build(); replace({ status: "COMPLETED" });
    db.aIQueryLog.findFirst.mockResolvedValueOnce(task()).mockResolvedValueOnce({ responseMessage: { responseSources: [{ documentId: "revoked-document" }] } });
    vi.mocked(documentIngestionService.getDocument).mockRejectedValueOnce(new AppError(404, "NOT_FOUND", "Document permission removed"));
    await expect(service.getTask(task().id, actor)).rejects.toMatchObject({ statusCode: 404 });
  });
  it("shows only task metadata to administrators and audits their consultation", async () => {
    const { service, db, task, replace } = build(); replace({ metadata: { ...taskMetadata(task().metadata), result: { answer: "Sensitive cached answer" } } as never });
    const activity = await service.activity({ id: "admin-1", role: "SUPER_ADMIN" });
    expect(JSON.stringify(activity)).not.toContain("Sensitive cached answer");
    expect(db.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ actorUserId: "admin-1", entityType: "AIContextualActivity" }) }));
  });
  it("does not expose owner IDs, titles, links or binary storage identifiers to DeepSeek", () => {
    const minimized = minimizeProviderToolData("getPreventiveMaintenance", { currentMileageKm: 46_900, vehicleId: "private-vin-id", items: [{ serviceType: "ENGINE_OIL_CHANGE", intervalKm: 8_000, remainingKm: 1_100, createdByUserId: "owner-secret", title: "User personal note", sourceReference: "private-url", storageKey: "private-key" }] });
    expect(JSON.stringify(minimized)).not.toMatch(/private|owner-secret|User personal note/);
    expect(minimized).toMatchObject({ items: [{ serviceType: "ENGINE_OIL_CHANGE", intervalKm: 8_000, remainingKm: 1_100 }] });
  });
  it("refuses a job whose actor or resource was changed outside the backend", async () => {
    const { service, task, chat } = build();
    task().vehicleId = "another-vehicle";
    await service.processPending();
    expect(chat).not.toHaveBeenCalled(); expect(task().errorCode).toBe("AI_TASK_SIGNATURE_INVALID");
  });
  it("refuses edited results and forged unsigned jobs before returning them", async () => {
    const { service, task, db } = build();
    (task().metadata as unknown as { result: unknown }).result = { answer: "Forged provider response", provider: "DEEPSEEK" };
    db.aIQueryLog.findFirst.mockResolvedValue(task());
    await expect(service.getTask(task().id, actor)).rejects.toMatchObject({ statusCode: 404 });
    task().metadata = { kind: "CONTEXTUAL_AGENT_TASK" };
    await expect(service.getTask(task().id, actor)).rejects.toMatchObject({ statusCode: 404 });
  });
});

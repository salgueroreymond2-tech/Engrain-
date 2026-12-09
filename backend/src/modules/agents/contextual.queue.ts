import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { Prisma, PrismaClient } from "../../generated/prisma/client";
import { env } from "../../config/env";
import { agentById, type AgentId } from "./agent.catalog";
import type { AgentActor } from "./agent.tools";

export const CONTEXTUAL_KIND = "CONTEXTUAL_AGENT_TASK";
export const contextualTaskFilter = { metadata: { path: ["kind"], equals: CONTEXTUAL_KIND } };
export const contextualModules = ["garage", "maintenance", "history", "diagnostics", "evidence", "research", "purchase", "passport", "knowledge", "workshop"] as const;
export type ContextualModule = typeof contextualModules[number];
export const moduleAgents: Record<ContextualModule, AgentId[]> = {
  garage: ["maintenance"], maintenance: ["maintenance"], history: ["vehicle-history"],
  diagnostics: ["vehicle-diagnostic"], evidence: ["evidence-reviewer"], research: ["vehicle-research"],
  purchase: ["vehicle-purchase-advisor"], passport: ["digital-passport-assistant"],
  knowledge: ["vehicle-knowledge-assistant"], workshop: ["workshop-assistant"]
};
// Server-owned questions: neither clients nor domain events can supply prompts.
export const contextualQuestions: Record<AgentId, string> = {
  maintenance: "Revisa el mantenimiento preventivo autorizado y los intervalos con fuente. Explica qué datos faltan y los próximos servicios configurados. No inventes intervalos, kilómetros recorridos ni reparaciones realizadas.",
  "vehicle-history": "Resume el historial autorizado y explica las discrepancias registradas de kilometraje o cobertura con sus fuentes. Un período sin registros no demuestra que no se realizó mantenimiento.",
  "vehicle-diagnostic": "Interpreta los códigos DTC de las lecturas autorizadas más recientes, explica sus límites y posibles comprobaciones profesionales. Distingue las lecturas simuladas; no certifiques fallas ni recomiendes escribir sobre módulos.",
  "evidence-reviewer": "Resume los metadatos y vínculos de las evidencias autorizadas e identifica documentación pendiente de revisión. No has leído archivos ni puedes certificar su autenticidad.",
  "vehicle-research": "Resume el estudio vehicular disponible y la procedencia de sus datos. Identifica qué información falta confirmar. No ejecutes nuevas consultas institucionales ni garantices propiedad o situación legal.",
  "vehicle-purchase-advisor": "Organiza la evidencia disponible para revisar una compra y enumera las comprobaciones pendientes con fuentes. No emitas una recomendación de compra ni un puntaje de confiabilidad mecánica.",
  "digital-passport-assistant": "Prepara un resumen de los registros autorizados disponibles para un pasaporte, sus secciones y límites. No crees enlaces ni cambies permisos o compartas información.",
  "vehicle-knowledge-assistant": "Consulta el conocimiento técnico vehicular autorizado e indexado para explicar los cuidados documentados de este vehículo. Cita fuentes reales; si no hay documentos pertinentes indícalo.",
  "workshop-assistant": "Resume las órdenes del taller autorizado, pendientes y documentación que requiere revisión. No cierres órdenes, confirmes reparaciones ni alteres inventario. Cita los registros disponibles."
};

export const contextualInspectSchema = z.object({
  module: z.enum(contextualModules), vehicleId: z.string().cuid().optional(), organizationId: z.string().cuid().optional()
}).strict().refine((value) => value.module === "workshop"
  ? Boolean(value.organizationId) && !value.vehicleId : Boolean(value.vehicleId) && !value.organizationId,
{ message: "Supply exactly the resource required by the selected module." });
export type ContextualInput = z.infer<typeof contextualInspectSchema>;

export const digestContext = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
export const contextualTaskId = (actorId: string, agentId: AgentId, resourceId: string, revision: string) =>
  `ctx_${digestContext([actorId, agentId, resourceId, revision])}`;

export type TaskMetadata = {
  kind: typeof CONTEXTUAL_KIND; agentId: AgentId; module: ContextualModule; trigger: string; revision: string;
  attempts: number; nextAttemptAt: string; leaseToken?: string; leaseUntil?: string; budgetDay?: string; budgetAttempts?: number; observedRevision?: string;
  result?: Prisma.InputJsonValue; signature?: string; sourceDocumentIds?: string[];
};
export const taskMetadata = (value: unknown): TaskMetadata => value as TaskMetadata;
type TaskIdentity = { id: string; userId: string; vehicleId: string | null; organizationId: string | null };
const canonical = (value: unknown): unknown => Array.isArray(value) ? value.map(canonical) : value && typeof value === "object"
  ? Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([key, item]) => [key, canonical(item)])) : value;
const signTask = (task: TaskIdentity, metadata: TaskMetadata) => {
  const { signature: _signature, ...unsigned } = metadata;
  const key = createHmac("sha256", env.JWT_REFRESH_SECRET).update("engrain-contextual-task-signing-v1").digest();
  return createHmac("sha256", key).update(JSON.stringify(canonical({ id: task.id, userId: task.userId, vehicleId: task.vehicleId, organizationId: task.organizationId, metadata: unsigned }))).digest("hex");
};
export const sealTaskMetadata = (task: TaskIdentity, metadata: TaskMetadata): TaskMetadata => ({ ...metadata, signature: signTask(task, metadata) });
/** Do not trust a queued actor/resource supplied through a database client outside Express. */
export const verifyContextualTask = (task: TaskIdentity & { metadata: unknown }) => {
  if (!task.metadata || typeof task.metadata !== "object") return false;
  const metadata = taskMetadata(task.metadata);
  if (typeof metadata.signature !== "string" || !/^[a-f0-9]{64}$/.test(metadata.signature)) return false;
  return timingSafeEqual(Buffer.from(metadata.signature, "hex"), Buffer.from(signTask(task, metadata), "hex"));
};
type QueueDb = Pick<PrismaClient, "aIQueryLog"> | Pick<Prisma.TransactionClient, "aIQueryLog">;
export const enqueueContextualTask = async (db: QueueDb, input: ContextualInput & {
  actor: AgentActor; revision: string; trigger: string; now?: Date;
}) => {
  const agentId = moduleAgents[input.module][0];
  const id = contextualTaskId(input.actor.id, agentId, input.vehicleId ?? input.organizationId!, input.revision);
  const metadata: TaskMetadata = { kind: CONTEXTUAL_KIND, agentId, module: input.module, trigger: input.trigger,
    revision: input.revision, attempts: 0, nextAttemptAt: (input.now ?? new Date()).toISOString() };
  return db.aIQueryLog.upsert({ where: { id }, update: {}, create: {
    id, userId: input.actor.id, vehicleId: input.vehicleId, organizationId: input.organizationId,
    provider: "LOCAL_EVIDENCE", status: "PENDING",
    questionHash: digestContext(contextualQuestions[agentId]), metadata: sealTaskMetadata({ id, userId: input.actor.id, vehicleId: input.vehicleId ?? null, organizationId: input.organizationId ?? null }, metadata) as unknown as Prisma.InputJsonValue
  }});
};

export type DomainAgentEvent = "VEHICLE_CREATED" | "VEHICLE_ODOMETER_UPDATED" | "MAINTENANCE_RECORDED" | "WORK_ORDER_COMPLETED" | "DOCUMENT_UPLOADED" | "OBD_SCAN_RECORDED";
const eventModules: Record<DomainAgentEvent, ContextualModule[]> = {
  VEHICLE_CREATED: ["maintenance"], VEHICLE_ODOMETER_UPDATED: ["maintenance", "history"],
  MAINTENANCE_RECORDED: ["maintenance", "history"], WORK_ORDER_COMPLETED: ["history", "evidence"],
  DOCUMENT_UPLOADED: ["evidence"], OBD_SCAN_RECORDED: ["diagnostics"]
};
/** Called INSIDE the domain transaction. Workers can see the task only after commit. */
export const enqueueDomainAgents = async (db: QueueDb, event: {
  type: DomainAgentEvent; actor: AgentActor; vehicleId: string; organizationId?: string; eventId: string;
}) => {
  if (!env.AI_CONTEXTUAL_ENABLED) return;
  for (const module of eventModules[event.type]) await enqueueContextualTask(db, {
    actor: event.actor, module, vehicleId: event.vehicleId, revision: `${event.type}:${event.eventId}`, trigger: event.type
  });
  if (event.organizationId && ["WORKSHOP_ADMIN", "MECHANIC", "SUPER_ADMIN"].includes(event.actor.role)) {
    await enqueueContextualTask(db, { actor: event.actor, module: "workshop", organizationId: event.organizationId,
      revision: `${event.type}:${event.eventId}`, trigger: event.type });
  }
};

export const contextualAgentLabel = (agentId: AgentId) => `${agentById(agentId).catalogId} · ${agentById(agentId).name}`;

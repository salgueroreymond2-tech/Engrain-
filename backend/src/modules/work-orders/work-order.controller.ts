import { enqueueDomainAgents } from "../agents/contextual.queue";
import { createHash, randomUUID } from "node:crypto";
import type { RequestHandler, Response } from "express";
import type { Prisma, WorkOrderStatus } from "../../generated/prisma/client";

import { servicePrisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { asyncHandler } from "../../shared/utils/async-handler";
import type { AuthenticatedUser } from "../../shared/types/auth";
import { mayServiceVehicle, type ResolvedVehicleAccess } from "../vehicles/vehicle-access.policy";
import { vehicleService } from "../vehicles/vehicle.service";
import { trustService } from "../trust/trust.service";
import { EvidenceVerificationService } from "../trust-engine/trust-engine.service";
import { createWorkOrderSchema, listWorkOrdersQuerySchema, receptionPreviewSchema, updateWorkOrderSchema, workOrderEvidenceHeadersSchema, workOrderIdSchema } from "./work-order.schemas";
import { classifyRequestedService } from "./reception.classification";

const workshopRoles = ["WORKSHOP_ADMIN", "MECHANIC"] as const;
const terminalStatuses = new Set<WorkOrderStatus>(["COMPLETED", "CANCELLED"]);

const getActor = (response: Response): AuthenticatedUser => {
  const actor = response.locals.auth as AuthenticatedUser | undefined;
  if (!actor) throw new AppError(401, "AUTHENTICATION_REQUIRED", "An active session is required.");
  return actor;
};

const isWorkshopRole = (role: AuthenticatedUser["role"]): boolean => workshopRoles.includes(role as typeof workshopRoles[number]);

const requireWorkshop = async (workshopId: string) => {
  const workshop = await servicePrisma.workshop.findUnique({
    where: { id: workshopId },
    select: {
      id: true,
      organizationId: true,
      isActive: true,
      organization: { select: { id: true, type: true, isActive: true } }
    }
  });

  if (!workshop || !workshop.isActive || !workshop.organization.isActive || workshop.organization.type !== "WORKSHOP") {
    throw new AppError(404, "WORKSHOP_NOT_FOUND", "The requested active workshop does not exist.");
  }
  return workshop;
};

const requireWorkshopMembership = async (organizationId: string, actor: AuthenticatedUser) => {
  if (actor.role === "SUPER_ADMIN") return;
  if (!isWorkshopRole(actor.role)) {
    throw new AppError(403, "FORBIDDEN", "An active workshop membership is required.");
  }

  const membership = await servicePrisma.organizationMember.findFirst({
    where: {
      organizationId,
      userId: actor.id,
      status: "ACTIVE",
      role: { in: [...workshopRoles] },
      organization: { is: { type: "WORKSHOP", isActive: true } }
    },
    select: { id: true }
  });

  if (!membership) {
    throw new AppError(404, "WORKSHOP_NOT_FOUND", "The requested workshop does not exist.");
  }
};

const requireVehicleServiceAccess = async (vehicleId: string, actor: AuthenticatedUser) => {
  const access = await vehicleService.accessFor(vehicleId, actor);
  if (!mayServiceVehicle(access)) {
    throw new AppError(403, "VEHICLE_SERVICE_GRANT_REQUIRED", "An active SERVICE or MANAGE vehicle grant is required.");
  }
  return access;
};

const requireWorkshopGrant = async (vehicleId: string, context: { workshopId: string; organizationId: string }) => {
  const grant = await servicePrisma.vehicleAccessGrant.findFirst({
    where: {
      vehicleId,
      status: "ACTIVE",
      permission: { in: ["SERVICE", "MANAGE"] },
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      AND: [{ OR: [{ workshopId: context.workshopId }, { organizationId: context.organizationId }] }]
    },
    select: { id: true }
  });
  if (!grant) {
    throw new AppError(403, "VEHICLE_SERVICE_GRANT_REQUIRED", "The selected workshop has no active SERVICE or MANAGE grant for this vehicle.");
  }
};

const resolveWorkshop = async (
  vehicleId: string,
  actor: AuthenticatedUser,
  requestedWorkshopId: string | undefined,
  vehicleAccess: ResolvedVehicleAccess
) => {
  if (requestedWorkshopId) {
    const workshop = await requireWorkshop(requestedWorkshopId);
    await requireWorkshopMembership(workshop.organizationId, actor);
    if (actor.role !== "SUPER_ADMIN" && vehicleAccess !== "OWNER") {
      await requireWorkshopGrant(vehicleId, { workshopId: workshop.id, organizationId: workshop.organizationId });
    }
    return workshop;
  }

  if (actor.role === "SUPER_ADMIN") {
    throw new AppError(422, "WORKSHOP_CONTEXT_REQUIRED", "A super administrator must supply workshopId.");
  }

  const memberships = await servicePrisma.organizationMember.findMany({
    where: {
      userId: actor.id,
      status: "ACTIVE",
      role: { in: [...workshopRoles] },
      organization: { is: { type: "WORKSHOP", isActive: true } }
    },
    select: { organizationId: true, organization: { select: { workshop: { select: { id: true, isActive: true } } } } }
  });
  const contexts = memberships
    .filter((membership) => membership.organization.workshop?.isActive)
    .map((membership) => ({ workshopId: membership.organization.workshop!.id, organizationId: membership.organizationId }));
  if (contexts.length === 0) {
    throw new AppError(403, "WORKSHOP_MEMBERSHIP_REQUIRED", "An active workshop membership is required.");
  }

  const grants = vehicleAccess === "OWNER"
    ? []
    : await servicePrisma.vehicleAccessGrant.findMany({
      where: {
        vehicleId,
        status: "ACTIVE",
        permission: { in: ["SERVICE", "MANAGE"] },
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }]
      },
      select: { workshopId: true, organizationId: true }
    });
  const candidates = contexts.filter((context) => vehicleAccess === "OWNER" || grants.some((grant) =>
    grant.workshopId === context.workshopId || grant.organizationId === context.organizationId
  ));
  if (candidates.length === 0) {
    throw new AppError(403, "VEHICLE_SERVICE_GRANT_REQUIRED", "No active workshop grant authorizes this vehicle.");
  }
  if (candidates.length > 1) {
    throw new AppError(422, "WORKSHOP_CONTEXT_REQUIRED", "Supply workshopId when more than one workshop can service this vehicle.");
  }
  return { id: candidates[0].workshopId, organizationId: candidates[0].organizationId };
};

const assertCanRead = async (vehicleId: string, organizationId: string, actor: AuthenticatedUser) => {
  await vehicleService.accessFor(vehicleId, actor);
  if (isWorkshopRole(actor.role)) await requireWorkshopMembership(organizationId, actor);
  else if (actor.role !== "VEHICLE_OWNER" && actor.role !== "SUPER_ADMIN") {
    throw new AppError(403, "FORBIDDEN", "This role cannot read work orders.");
  }
};

const serializeWorkOrder = <T extends { createdByUserId: string }>(workOrder: T) => {
  const value = workOrder as T & { items?: Array<{ id: string; type: string; status: string; description: string; quantity: number; unitPriceCents: number | null; partNumber: string | null; completedAt: Date | null }>; evidences?: Array<{ id: string; type: string; category: string; description: string | null; fileName: string; mimeType: string; sizeBytes: number; sha256: string; createdAt: Date; uploadedByUserId: string; workOrderLineItemId: string | null; uploadedBy?: { name: string } }>; assignedMechanic?: { name: string } | null; closedBy?: { name: string } | null };
  const { createdByUserId, items, evidences, assignedMechanic, closedBy, ...workOrderData } = value;
  return {
    ...workOrderData,
    createdById: createdByUserId,
    assignedMechanicName: assignedMechanic?.name,
    closedByName: closedBy?.name,
    items: (items ?? []).map((item) => ({ ...item, unitPrice: (item.unitPriceCents ?? 0) / 100, totalPrice: ((item.unitPriceCents ?? 0) / 100) * item.quantity, completed: item.status === "COMPLETED" || item.status === "USED" })),
    evidences: (evidences ?? []).map((evidence) => ({ ...evidence, notes: evidence.description ?? undefined }))
  };
};

const workOrderInclude = {
  items: { orderBy: { createdAt: "asc" as const } },
  evidences: { select: { id: true, type: true, category: true, description: true, fileName: true, mimeType: true, sizeBytes: true, sha256: true, createdAt: true, uploadedByUserId: true, workOrderLineItemId: true, uploadedBy: { select: { name: true } } } },
  maintenanceRecords: { select: { id: true, status: true, integrityStatus: true } },
  assignedMechanic: { select: { name: true } },
  closedBy: { select: { name: true } }
};

const normalizeItemStatus = (item: { type: string; status?: string; completed?: boolean }) => item.status ?? (item.completed ? item.type === "PART" || item.type === "SUPPLY" ? "USED" : "COMPLETED" : item.type === "PART" || item.type === "SUPPLY" ? "REQUESTED" : "PENDING");

const syncWorkOrderItems = async (transaction: Prisma.TransactionClient, workOrderId: string, inputItems: Array<{
  id?: string; type: "PROCEDURE" | "DIAGNOSTIC" | "PART" | "SUPPLY"; status?: "PENDING" | "COMPLETED" | "CANCELLED" | "REQUESTED" | "RESERVED" | "USED" | "RETURNED";
  completed?: boolean; description: string; quantity: number; unitPrice?: number; unitPriceCents?: number; partNumber?: string;
}>) => {
  const existing = await transaction.workOrderLineItem.findMany({ where: { workOrderId }, select: { id: true } });
  const existingIds = new Set(existing.map(({ id }) => id));
  const suppliedIds = inputItems.flatMap((item) => item.id && existingIds.has(item.id) ? [item.id] : []);
  if (inputItems.some((item) => item.id && !existingIds.has(item.id))) throw new AppError(404, "WORK_ORDER_ITEM_NOT_FOUND", "An activity does not belong to this work order.");
  await transaction.workOrderLineItem.deleteMany({ where: { workOrderId, ...(suppliedIds.length ? { id: { notIn: suppliedIds } } : {}) } });
  for (const item of inputItems) {
    const status = normalizeItemStatus(item) as "PENDING" | "COMPLETED" | "CANCELLED" | "REQUESTED" | "RESERVED" | "USED" | "RETURNED";
    const data = {
      type: item.type,
      status,
      description: item.description,
      quantity: item.quantity,
      partNumber: item.partNumber,
      unitPriceCents: item.unitPriceCents ?? (item.unitPrice === undefined ? undefined : Math.round(item.unitPrice * 100)),
      completedAt: status === "COMPLETED" || status === "USED" ? new Date() : null
    };
    if (item.id) await transaction.workOrderLineItem.update({ where: { id: item.id }, data });
    else await transaction.workOrderLineItem.create({ data: { workOrderId, ...data } });
  }
};

const assertWorkOrderMaintenanceFinalized = (records: Array<{ status: string; integrityStatus: string }>) => {
  if (records.length > 1) throw new AppError(409, "WORK_ORDER_MAINTENANCE_AMBIGUOUS", "More than one maintenance record is linked to this work order; reconcile it before retrying.");
  if (records.length === 0) throw new AppError(409, "WORK_ORDER_MAINTENANCE_RECONCILIATION_REQUIRED", "This previously completed order has no linked maintenance record. Review and reconcile it before retrying.");
  if (records[0].status !== "COMPLETED" || records[0].integrityStatus !== "FINALIZED") throw new AppError(409, "WORK_ORDER_MAINTENANCE_CONFLICT", "A non-finalized maintenance record is already linked to this work order.");
};

export const previewReception: RequestHandler = asyncHandler(async (request, response) => {
  const actor = getActor(response);
  const input = receptionPreviewSchema.parse(request.body);
  const access = await requireVehicleServiceAccess(input.vehicleId, actor);
  const workshop = await resolveWorkshop(input.vehicleId, actor, input.workshopId, access);
  const executionId = randomUUID();
  const description = [
    `Motivo de visita: ${input.reason}`,
    input.symptoms ? `Síntomas declarados: ${input.symptoms}` : undefined,
    input.requestedService ? `Servicio solicitado: ${input.requestedService}` : undefined,
    input.observations ? `Observaciones: ${input.observations}` : undefined
  ].filter(Boolean).join("\n");
  const missing = [
    ...(!input.symptoms ? ["Síntomas u observaciones del cliente"] : []),
    ...(!input.requestedService ? ["Servicio solicitado, si se conoce"] : [])
  ];
  await servicePrisma.auditLog.create({ data: {
    actorUserId: actor.id, organizationId: workshop.organizationId, vehicleId: input.vehicleId,
    action: "CREATE", entityType: "ReceptionPreview", entityId: executionId,
    requestId: response.locals.requestId as string | undefined,
    metadata: { agentId: "AG-13", version: "1.0", provider: "deterministic", status: "COMPLETED" }
  } });
  response.status(200).json({ success: true, data: {
    agentId: "AG-13", executionId, status: "COMPLETED", isSimulated: false, requiresApproval: true,
    draft: { vehicleId: input.vehicleId, workshopId: workshop.id, title: input.requestedService || "Recepción para revisión", description, status: "DRAFT" },
    classification: classifyRequestedService(input.requestedService),
    missing, warnings: ["Resumen de lo declarado; no es un diagnóstico ni una cotización.", "La orden no se crea hasta que una persona confirme."],
    sources: ["Datos proporcionados en la recepción"], createdAt: new Date().toISOString()
  } });
});

export const listWorkOrders: RequestHandler = asyncHandler(async (request, response) => {
  const actor = getActor(response);
  const filters = listWorkOrdersQuerySchema.parse(request.query);
  const where: Prisma.WorkOrderWhereInput = {
    ...(filters.vehicleId ? { vehicleId: filters.vehicleId } : {}),
    ...(filters.workshopId ? { workshopId: filters.workshopId } : {}),
    ...(filters.status ? { status: filters.status } : {})
  };

  if (actor.role === "SUPER_ADMIN") {
    // Super administrators can inspect work orders after authentication.
  } else if (isWorkshopRole(actor.role)) {
    const memberships = await servicePrisma.organizationMember.findMany({
      where: {
        userId: actor.id,
        status: "ACTIVE",
        role: { in: [...workshopRoles] },
        organization: { is: { type: "WORKSHOP", isActive: true } }
      },
      select: { organizationId: true }
    });
    const organizationIds = [...new Set(memberships.map((membership) => membership.organizationId))];
    if (organizationIds.length === 0) {
      throw new AppError(403, "FORBIDDEN", "An active workshop membership is required.");
    }
    where.organizationId = { in: organizationIds };
  } else if (actor.role === "VEHICLE_OWNER") {
    const vehicles = await vehicleService.list(actor);
    const vehicleIds = vehicles.map((vehicle) => vehicle.id);
    where.vehicleId = filters.vehicleId
      ? { in: vehicleIds.includes(filters.vehicleId) ? [filters.vehicleId] : [] }
      : { in: vehicleIds };
  } else {
    throw new AppError(403, "FORBIDDEN", "This role cannot read work orders.");
  }

  const workOrders = await servicePrisma.workOrder.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
    include: workOrderInclude
  });

  const visible: typeof workOrders = [];
  for (const workOrder of workOrders) {
    try {
      await assertCanRead(workOrder.vehicleId, workOrder.organizationId, actor);
      visible.push(workOrder);
    } catch (error) {
      if (error instanceof AppError && error.statusCode === 404) continue;
      throw error;
    }
  }

  response.status(200).json({ success: true, data: visible.map(serializeWorkOrder) });
});

export const createWorkOrder: RequestHandler = asyncHandler(async (request, response) => {
  const actor = getActor(response);
  const input = createWorkOrderSchema.parse(request.body);
  const vehicleAccess = await requireVehicleServiceAccess(input.vehicleId, actor);
  const workshop = await resolveWorkshop(input.vehicleId, actor, input.workshopId, vehicleAccess);

  const status = input.status ?? "DRAFT";
  if (terminalStatuses.has(status)) {
    throw new AppError(422, "INVALID_INITIAL_WORK_ORDER_STATUS", "A work order must be created before it can be completed or cancelled.");
  }
  if (input.idempotencyKey && status !== "DRAFT") {
    throw new AppError(422, "IDEMPOTENCY_REQUIRES_DRAFT", "La clave de recepción sólo admite órdenes en borrador.");
  }

  const reference = input.idempotencyKey
    ? `WO-${createHash('sha256').update(JSON.stringify([actor.id, workshop.id, input.idempotencyKey])).digest('hex').slice(0, 40)}`
    : `WO-${randomUUID()}`;
  const existingForKey = async () => {
    const existing = await servicePrisma.workOrder.findUnique({ where: { reference } });
    if (!existing) return undefined;
    if (existing.createdByUserId !== actor.id || existing.vehicleId !== input.vehicleId || existing.workshopId !== workshop.id || existing.organizationId !== workshop.organizationId || existing.title !== input.title || (existing.description ?? null) !== (input.description ?? null)) {
      throw new AppError(409, "IDEMPOTENCY_KEY_CONFLICT", "Esta clave ya fue usada con otros datos de recepción.");
    }
    return existing;
  };
  if (input.idempotencyKey) {
    const existing = await existingForKey();
    if (existing) { response.status(200).json({ success: true, data: serializeWorkOrder(existing) }); return; }
  }

  let workOrder;
  try {
    workOrder = await servicePrisma.$transaction(async (transaction) => {
      const created = await transaction.workOrder.create({
        data: {
          reference,
          vehicleId: input.vehicleId,
          workshopId: workshop.id,
          organizationId: workshop.organizationId,
          createdByUserId: actor.id,
          title: input.title,
          description: input.description,
          ...(input.receptionMileageKm !== undefined ? { receptionMileageKm: input.receptionMileageKm } : {}),
          status
        }
      });
      await transaction.auditLog.create({
        data: {
          actorUserId: actor.id,
          organizationId: workshop.organizationId,
          vehicleId: input.vehicleId,
          action: "CREATE",
          entityType: "WorkOrder",
          entityId: created.id,
          requestId: response.locals.requestId as string | undefined,
          metadata: { status: created.status, reference: created.reference }
        }
      });
      return created;
    });
  } catch (error) {
    if (input.idempotencyKey && error instanceof Error && 'code' in error && error.code === 'P2002') {
      const existing = await existingForKey();
      if (existing) { response.status(200).json({ success: true, data: serializeWorkOrder(existing) }); return; }
    }
    throw error;
  }

  response.status(201).json({ success: true, data: serializeWorkOrder(workOrder) });
});

export const getWorkOrder: RequestHandler = asyncHandler(async (request, response) => {
  const actor = getActor(response);
  const { id } = workOrderIdSchema.parse(request.params);
  const workOrder = await servicePrisma.workOrder.findUnique({ where: { id }, include: workOrderInclude });
  if (!workOrder) throw new AppError(404, "WORK_ORDER_NOT_FOUND", "The requested work order does not exist.");

  await assertCanRead(workOrder.vehicleId, workOrder.organizationId, actor);
  response.status(200).json({ success: true, data: serializeWorkOrder(workOrder) });
});

export const uploadWorkOrderEvidence: RequestHandler = asyncHandler(async (request, response) => {
  const actor = getActor(response);
  const { id } = workOrderIdSchema.parse(request.params);
  const workOrder = await servicePrisma.workOrder.findUnique({ where: { id }, select: { id: true, vehicleId: true, organizationId: true, status: true } });
  if (!workOrder) throw new AppError(404, "WORK_ORDER_NOT_FOUND", "The requested work order does not exist.");
  if (actor.role !== "SUPER_ADMIN" && !isWorkshopRole(actor.role)) throw new AppError(403, "FORBIDDEN", "Only an active workshop member may upload work order evidence.");
  if (actor.role !== "SUPER_ADMIN") await requireWorkshopMembership(workOrder.organizationId, actor);
  await requireVehicleServiceAccess(workOrder.vehicleId, actor);
  if (terminalStatuses.has(workOrder.status)) throw new AppError(409, "WORK_ORDER_CLOSED", "Evidence cannot be added after a work order is closed.");
  const headers = workOrderEvidenceHeadersSchema.parse({
    fileName: Buffer.from(String(request.headers["x-file-name"] ?? ""), "base64url").toString("utf8"),
    mimeType: request.headers["x-file-mime-type"],
    category: request.headers["x-evidence-category"],
    workOrderItemId: request.headers["x-work-order-item-id"],
    description: request.headers["x-evidence-description"] ? Buffer.from(String(request.headers["x-evidence-description"]), "base64url").toString("utf8") : undefined
  });
  if (!Buffer.isBuffer(request.body)) throw new AppError(415, "RAW_EVIDENCE_REQUIRED", "Evidence must be uploaded as raw bytes.");
  const registered = await EvidenceVerificationService.upload(workOrder.vehicleId, actor, {
    bytes: request.body,
    fileName: headers.fileName,
    mimeType: headers.mimeType,
    type: headers.mimeType === "application/pdf" ? "PDF" : "IMAGE",
    workOrderId: workOrder.id,
    workOrderItemId: headers.workOrderItemId,
    category: headers.category,
    description: headers.description
  }, response.locals.requestId as string | undefined);
  response.status(201).json({ success: true, data: registered });
});

export const updateWorkOrder: RequestHandler = asyncHandler(async (request, response) => {
  const actor = getActor(response);
  const { id } = workOrderIdSchema.parse(request.params);
  const input = updateWorkOrderSchema.parse(request.body);
  const workOrder = await servicePrisma.workOrder.findUnique({ where: { id } });
  if (!workOrder) throw new AppError(404, "WORK_ORDER_NOT_FOUND", "The requested work order does not exist.");

  if (actor.role !== "SUPER_ADMIN" && !isWorkshopRole(actor.role)) {
    throw new AppError(403, "FORBIDDEN", "Only an active workshop member may update a work order.");
  }
  if (actor.role !== "SUPER_ADMIN") await requireWorkshopMembership(workOrder.organizationId, actor);
  await requireVehicleServiceAccess(workOrder.vehicleId, actor);

  if (terminalStatuses.has(workOrder.status)) {
    if (workOrder.status === "COMPLETED" && input.status === "COMPLETED") {
      const existing = await servicePrisma.workOrder.findUnique({ where: { id }, include: workOrderInclude });
      assertWorkOrderMaintenanceFinalized(existing?.maintenanceRecords ?? []);
      response.status(200).json({ success: true, data: serializeWorkOrder(existing!) });
      return;
    }
    throw new AppError(409, "WORK_ORDER_CLOSED", "A completed or cancelled work order cannot be edited.");
  }

  const nextStatus = input.status ?? workOrder.status;
  const changes = {
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.description !== undefined ? { description: input.description } : {}),
    ...(input.status !== undefined ? { status: input.status } : {}),
    ...(input.receptionMileageKm !== undefined ? { receptionMileageKm: input.receptionMileageKm } : {}),
    ...(input.completionMileageKm !== undefined ? { completionMileageKm: input.completionMileageKm } : {}),
    ...(terminalStatuses.has(nextStatus) ? { closedAt: new Date(), closedByUserId: actor.id } : {})
  } satisfies Prisma.WorkOrderUpdateManyMutationInput;
  const changedFields = Object.keys(input).filter((field) => field !== "closedAt").sort();

  if (changedFields.length === 0) {
    throw new AppError(422, "EMPTY_UPDATE", "At least one work order field must be supplied.");
  }

  const updated = await servicePrisma.$transaction(async (transaction) => {
    await transaction.$queryRaw`SELECT "id" FROM "work_orders" WHERE "id" = ${workOrder.id} FOR UPDATE`;
    const currentBeforeUpdate = await transaction.workOrder.findUniqueOrThrow({ where: { id: workOrder.id } });
    if (terminalStatuses.has(currentBeforeUpdate.status)) {
      if (currentBeforeUpdate.status === "COMPLETED" && input.status === "COMPLETED") {
        const alreadyCompleted = await transaction.workOrder.findUniqueOrThrow({ where: { id: workOrder.id }, include: workOrderInclude });
        assertWorkOrderMaintenanceFinalized(alreadyCompleted.maintenanceRecords);
        return alreadyCompleted;
      }
      throw new AppError(409, "WORK_ORDER_CLOSED", "A completed or cancelled work order cannot be edited.");
    }
    if (input.items !== undefined) await syncWorkOrderItems(transaction, workOrder.id, input.items);
    const result = await transaction.workOrder.updateMany({
      where: { id: workOrder.id, updatedAt: currentBeforeUpdate.updatedAt },
      data: changes
    });
    if (result.count !== 1) {
      throw new AppError(409, "WORK_ORDER_CHANGED", "The work order changed during this request. Reload it and retry.");
    }
    let current = await transaction.workOrder.findUniqueOrThrow({ where: { id: workOrder.id, }, include: workOrderInclude });
    if (current.status === "COMPLETED") {
      if (current.maintenanceRecords.length > 1) throw new AppError(409, "WORK_ORDER_MAINTENANCE_AMBIGUOUS", "More than one maintenance record is already linked to this work order; reconcile it before closing.");
      if (current.maintenanceRecords.length === 1) assertWorkOrderMaintenanceFinalized(current.maintenanceRecords);
      if (current.maintenanceRecords.length === 0) {
        await trustService.createCompletedWorkOrderMaintenance(transaction as unknown as import("../../generated/prisma/client").Prisma.TransactionClient, {
          workOrderId: current.id,
          vehicleId: current.vehicleId,
          workshopId: current.workshopId,
          organizationId: current.organizationId,
          actor,
          title: current.title,
          description: current.description ?? undefined,
          performedAt: current.closedAt ?? new Date(),
          mileageKm: current.completionMileageKm ?? current.receptionMileageKm ?? undefined,
          items: current.items,
          evidenceIds: current.evidences.map((evidence) => evidence.id),
          requestId: response.locals.requestId as string | undefined
        });
        current = await transaction.workOrder.findUniqueOrThrow({ where: { id: workOrder.id }, include: workOrderInclude });
      }
    }
    const workOrderAudit = await transaction.auditLog.create({
      data: {
        actorUserId: actor.id,
        organizationId: workOrder.organizationId,
        vehicleId: workOrder.vehicleId,
        action: "UPDATE",
        entityType: "WorkOrder",
        entityId: workOrder.id,
        requestId: response.locals.requestId as string | undefined,
        metadata: { changedFields, status: current.status, closedAtSetByServer: terminalStatuses.has(current.status) }
      }
    });
    if (current.status !== currentBeforeUpdate.status) {
      await transaction.n8nWorkflowEvent.create({
        data: {
          eventKey: `work-order-status:${workOrderAudit.id}`,
          eventType: "WORK_ORDER_STATUS_CHANGED",
          entityId: current.id,
          status: current.status
        }
      });
    }
    if (current.status === "COMPLETED") await enqueueDomainAgents(transaction, { type: "WORK_ORDER_COMPLETED", actor, vehicleId: current.vehicleId,
      organizationId: current.organizationId, eventId: workOrderAudit.id });
    return current;
  });

  response.status(200).json({ success: true, data: serializeWorkOrder(updated) });
});

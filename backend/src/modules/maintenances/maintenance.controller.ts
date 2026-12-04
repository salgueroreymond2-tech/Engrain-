import type { RequestHandler, Response } from "express";
import type { MaintenanceScheduleStatus, MaintenanceStatus, RecordSource } from "../../../generated/service-verification-client-runtime";

import { servicePrisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { asyncHandler } from "../../shared/utils/async-handler";
import type { AuthenticatedUser } from "../../shared/types/auth";
import { mayServiceVehicle, type ResolvedVehicleAccess } from "../vehicles/vehicle-access.policy";
import { vehicleService } from "../vehicles/vehicle.service";
import { trustService } from "../trust/trust.service";
import {
  createMaintenanceSchema,
  listMaintenancesQuerySchema,
  maintenanceIdSchema,
  updateMaintenanceSchema
} from "./maintenance.schemas";

const workshopRoles = ["WORKSHOP_ADMIN", "MECHANIC"] as const;
type WorkshopContext = { workshopId: string; organizationId: string };
type MaintenanceApiStatus = "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

const getActor = (response: Response): AuthenticatedUser => {
  const actor = response.locals.auth as AuthenticatedUser | undefined;
  if (!actor) throw new AppError(401, "AUTHENTICATION_REQUIRED", "An active session is required.");
  return actor;
};

const isWorkshopActor = (actor: AuthenticatedUser): boolean =>
  workshopRoles.includes(actor.role as typeof workshopRoles[number]);

const requireVehicleServiceAccess = async (vehicleId: string, actor: AuthenticatedUser) => {
  const access = await vehicleService.accessFor(vehicleId, actor);
  if (!mayServiceVehicle(access)) {
    throw new AppError(403, "VEHICLE_SERVICE_GRANT_REQUIRED", "An active SERVICE or MANAGE vehicle grant is required.");
  }
  return access;
};

const requireWorkshop = async (workshopId: string, actor: AuthenticatedUser) => {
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

  if (actor.role !== "SUPER_ADMIN") {
    if (!isWorkshopActor(actor)) throw new AppError(403, "FORBIDDEN", "An active workshop membership is required.");
    const membership = await servicePrisma.organizationMember.findFirst({
      where: {
        organizationId: workshop.organizationId,
        userId: actor.id,
        status: "ACTIVE",
        role: { in: [...workshopRoles] }
      },
      select: { id: true }
    });
    if (!membership) throw new AppError(404, "WORKSHOP_NOT_FOUND", "The requested workshop does not exist.");
  }
  return { workshopId: workshop.id, organizationId: workshop.organizationId };
};

const hasWorkshopServiceGrant = async (vehicleId: string, context: WorkshopContext, vehicleAccess: ResolvedVehicleAccess) => {
  if (vehicleAccess === "OWNER") return;
  const now = new Date();
  const grant = await servicePrisma.vehicleAccessGrant.findFirst({
    where: {
      vehicleId,
      status: "ACTIVE",
      permission: { in: ["SERVICE", "MANAGE"] },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      AND: [{ OR: [{ workshopId: context.workshopId }, { organizationId: context.organizationId }] }]
    },
    select: { id: true }
  });
  if (!grant) {
    throw new AppError(403, "VEHICLE_SERVICE_GRANT_REQUIRED", "The selected workshop has no active SERVICE or MANAGE grant for this vehicle.");
  }
};

const resolveWorkshopContext = async (
  vehicleId: string,
  actor: AuthenticatedUser,
  input: { workshopId?: string; workOrderId?: string },
  vehicleAccess: ResolvedVehicleAccess
): Promise<WorkshopContext | undefined> => {
  if (!isWorkshopActor(actor) && actor.role !== "SUPER_ADMIN") {
    if (input.workshopId || input.workOrderId) {
      throw new AppError(403, "FORBIDDEN", "Only an authorized workshop member may attribute a maintenance to a workshop.");
    }
    return undefined;
  }

  if (input.workOrderId) {
    const workOrder = await servicePrisma.workOrder.findUnique({
      where: { id: input.workOrderId },
      select: { id: true, vehicleId: true, workshopId: true, organizationId: true, status: true }
    });
    if (!workOrder || workOrder.vehicleId !== vehicleId || workOrder.status === "CANCELLED") {
      throw new AppError(404, "WORK_ORDER_NOT_FOUND", "The requested work order is unavailable for this vehicle.");
    }
    if (input.workshopId && input.workshopId !== workOrder.workshopId) {
      throw new AppError(422, "WORKSHOP_MISMATCH", "The work order and workshop must belong to the same organization context.");
    }
    const context = await requireWorkshop(workOrder.workshopId, actor);
    if (context.organizationId !== workOrder.organizationId) {
      throw new AppError(409, "WORK_ORDER_ORGANIZATION_MISMATCH", "The work order workshop organization is inconsistent.");
    }
    if (actor.role !== "SUPER_ADMIN") await hasWorkshopServiceGrant(vehicleId, context, vehicleAccess);
    return context;
  }

  if (input.workshopId) {
    const context = await requireWorkshop(input.workshopId, actor);
    if (actor.role !== "SUPER_ADMIN") await hasWorkshopServiceGrant(vehicleId, context, vehicleAccess);
    return context;
  }

  if (actor.role === "SUPER_ADMIN") return undefined;

  const memberships = await servicePrisma.organizationMember.findMany({
    where: {
      userId: actor.id,
      status: "ACTIVE",
      role: { in: [...workshopRoles] },
      organization: { is: { type: "WORKSHOP", isActive: true } }
    },
    select: {
      organizationId: true,
      organization: { select: { workshop: { select: { id: true, isActive: true } } } }
    }
  });
  const workshopContexts = memberships
    .filter((membership) => membership.organization.workshop?.isActive)
    .map((membership) => ({ workshopId: membership.organization.workshop!.id, organizationId: membership.organizationId }));
  if (workshopContexts.length === 0) {
    throw new AppError(403, "WORKSHOP_MEMBERSHIP_REQUIRED", "An active workshop membership is required to record workshop provenance.");
  }

  const grants = await servicePrisma.vehicleAccessGrant.findMany({
    where: {
      vehicleId,
      status: "ACTIVE",
      permission: { in: ["SERVICE", "MANAGE"] },
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }]
    },
    select: { workshopId: true, organizationId: true }
  });
  const candidates = workshopContexts.filter((context) => vehicleAccess === "OWNER" || grants.some((grant) =>
    grant.workshopId === context.workshopId || grant.organizationId === context.organizationId
  ));
  if (candidates.length === 0) {
    throw new AppError(403, "VEHICLE_SERVICE_GRANT_REQUIRED", "No active workshop grant authorizes this vehicle record.");
  }
  if (candidates.length > 1) {
    throw new AppError(422, "WORKSHOP_CONTEXT_REQUIRED", "Supply workshopId or workOrderId when more than one authorized workshop is available.");
  }
  return candidates[0];
};

const serializeRecord = (record: {
  id: string;
  vehicleId: string;
  createdByUserId: string;
  status: MaintenanceStatus;
  title: string;
  category: string | null;
  description: string | null;
  performedAt: Date | null;
  mileageKm: number | null;
  responsibleType: string | null;
  responsibleLabel: string | null;
  laborCostCents: number | null;
  currency: string | null;
  createdAt: Date;
  updatedAt: Date;
  finalizedAt: Date | null;
  recordSource: RecordSource;
  integrityStatus: string;
  evidenceStatus: string;
  identityStatus: string;
  isSimulated: boolean;
  version: number;
  workOrderId: string | null;
  workshopId: string | null;
  supersedesId: string | null;
  correctionReason: string | null;
  parts: Array<{ id: string; name: string; partNumber: string | null; quantity: number; unitCostCents: number | null }>;
  evidences: Array<{ id: string; fileName: string; type: string; mimeType: string; sizeBytes: number; sha256: string; createdAt: Date }>;
}) => ({
  id: record.id,
  vehicleId: record.vehicleId,
  createdById: record.createdByUserId,
  status: record.status,
  title: record.title,
  category: record.category ?? undefined,
  description: record.description ?? undefined,
  completedAt: record.status === "COMPLETED" ? (record.performedAt ?? record.finalizedAt)?.toISOString() : undefined,
  performedAt: record.performedAt?.toISOString(),
  dueDate: undefined,
  mileageKm: record.mileageKm ?? undefined,
  responsibleType: record.responsibleType ?? undefined,
  responsibleLabel: record.responsibleLabel ?? undefined,
  laborCostCents: record.laborCostCents ?? undefined,
  currency: record.currency ?? undefined,
  createdAt: record.createdAt.toISOString(),
  updatedAt: record.updatedAt.toISOString(),
  recordType: "MAINTENANCE_RECORD" as const,
  recordSource: record.recordSource,
  integrityStatus: record.integrityStatus,
  evidenceStatus: record.evidenceStatus,
  identityStatus: record.identityStatus,
  isSimulated: record.isSimulated,
  version: record.version,
  workOrderId: record.workOrderId ?? undefined,
  workshopId: record.workshopId ?? undefined,
  supersedesId: record.supersedesId ?? undefined,
  correctionReason: record.correctionReason ?? undefined,
  parts: record.parts.map((part) => ({ id: part.id, name: part.name, partNumber: part.partNumber ?? undefined, quantity: part.quantity, unitCostCents: part.unitCostCents ?? undefined })),
  evidences: record.evidences.map(({ id, fileName, type, mimeType, sizeBytes, sha256, createdAt }) => ({ id, fileName, type, mimeType, sizeBytes, sha256, createdAt: createdAt.toISOString() }))
});

const serializeSchedule = (schedule: {
  id: string;
  vehicleId: string;
  createdByUserId: string;
  title: string;
  notes: string | null;
  nextDueMileageKm: number | null;
  nextDueAt: Date | null;
  status: MaintenanceScheduleStatus;
  createdAt: Date;
  updatedAt: Date;
}) => ({
  id: schedule.id,
  vehicleId: schedule.vehicleId,
  createdById: schedule.createdByUserId,
  // A completed schedule is not a completed maintenance procedure. Keep the
  // frontend compatibility status neutral and expose the schedule state apart.
  status: "SCHEDULED" as const,
  title: schedule.title,
  description: schedule.notes ?? undefined,
  dueDate: schedule.nextDueAt?.toISOString(),
  mileageKm: schedule.nextDueMileageKm ?? undefined,
  createdAt: schedule.createdAt.toISOString(),
  updatedAt: schedule.updatedAt.toISOString(),
  recordType: "MAINTENANCE_SCHEDULE" as const,
  scheduleStatus: schedule.status
});

export const listMaintenances: RequestHandler = asyncHandler(async (request, response) => {
  const actor = getActor(response);
  const filters = listMaintenancesQuerySchema.parse(request.query);
  let vehicleIds: string[];
  if (filters.vehicleId) {
    await vehicleService.accessFor(filters.vehicleId, actor);
    vehicleIds = [filters.vehicleId];
  } else {
    const vehicles = await vehicleService.list(actor);
    vehicleIds = vehicles.map((vehicle) => vehicle.id);
  }
  if (vehicleIds.length === 0) {
    response.status(200).json({ success: true, data: [] });
    return;
  }

  const scheduleQuery = filters.status && filters.status !== "SCHEDULED"
    ? Promise.resolve([])
    : servicePrisma.maintenanceSchedule.findMany({
      where: {
        vehicleId: { in: vehicleIds },
        status: { in: ["ACTIVE", "PAUSED"] }
      },
      orderBy: [{ nextDueAt: "asc" }, { createdAt: "desc" }],
      take: 200
    });
  const [records, schedules] = await Promise.all([
    servicePrisma.maintenanceRecord.findMany({
      where: { vehicleId: { in: vehicleIds }, ...(filters.status ? { status: filters.status } : {}) },
      orderBy: [{ performedAt: "desc" }, { createdAt: "desc" }],
      take: 200,
      include: { parts: true, evidences: { select: { id: true, fileName: true, type: true, mimeType: true, sizeBytes: true, sha256: true, createdAt: true } } }
    }),
    scheduleQuery
  ]);
  const data = [...records.map(serializeRecord), ...schedules.map(serializeSchedule)]
    .filter((item) => !filters.status || item.status === filters.status)
    .sort((left, right) => {
      const leftDate = "completedAt" in left ? left.completedAt ?? left.dueDate ?? left.createdAt : left.dueDate ?? left.createdAt;
      const rightDate = "completedAt" in right ? right.completedAt ?? right.dueDate ?? right.createdAt : right.dueDate ?? right.createdAt;
      return rightDate.localeCompare(leftDate);
    });
  response.status(200).json({ success: true, data });
});

export const createMaintenance: RequestHandler = asyncHandler(async (request, response) => {
  const actor = getActor(response);
  const input = createMaintenanceSchema.parse(request.body);
  const vehicleAccess = await requireVehicleServiceAccess(input.vehicleId, actor);
  const status = input.status ?? "SCHEDULED";
  if (status === "CANCELLED") {
    throw new AppError(422, "INVALID_MAINTENANCE_STATUS", "A new maintenance cannot start in CANCELLED state.");
  }

  const workshop = await resolveWorkshopContext(input.vehicleId, actor, {
    workshopId: input.workshopId,
    workOrderId: input.workOrderId
  }, vehicleAccess);

  if (status === "SCHEDULED") {
    if (input.completedAt || input.workOrderId) {
      throw new AppError(422, "INVALID_SCHEDULE_INPUT", "A schedule cannot contain a completion date or work order reference.");
    }
    const schedule = await servicePrisma.$transaction(async (transaction) => {
      const created = await transaction.maintenanceSchedule.create({
        data: {
          vehicleId: input.vehicleId,
          createdByUserId: actor.id,
          title: input.title,
          notes: input.description,
          nextDueAt: input.dueDate ? new Date(input.dueDate) : null,
          nextDueMileageKm: input.mileageKm
        }
      });
      await transaction.auditLog.create({
        data: {
          actorUserId: actor.id,
          organizationId: workshop?.organizationId,
          vehicleId: input.vehicleId,
          action: "CREATE",
          entityType: "MaintenanceSchedule",
          entityId: created.id,
          requestId: response.locals.requestId as string | undefined,
          metadata: { status: created.status, hasDueDate: Boolean(created.nextDueAt) }
        }
      });
      return created;
    });
    response.status(201).json({ success: true, data: serializeSchedule(schedule) });
    return;
  }

  if (input.dueDate) {
    throw new AppError(422, "DUE_DATE_REQUIRES_SCHEDULE", "Use SCHEDULED status to register a future maintenance date.");
  }
  const recordSource: RecordSource = workshop ? "WORKSHOP_RECORDED" : "OWNER_DECLARED";
  const record = await trustService.createMaintenance(input.vehicleId, actor, {
    title: input.title,
    description: input.description,
    performedAt: input.completedAt ? new Date(input.completedAt) : undefined,
    mileageKm: input.mileageKm,
    workOrderId: input.workOrderId,
    workshopId: workshop?.workshopId,
    organizationId: workshop?.organizationId,
    recordSource,
    evidenceIds: [],
    parts: [],
    status: status === "COMPLETED" ? "IN_PROGRESS" : status
  }, response.locals.requestId as string | undefined);

  const saved = status === "COMPLETED"
    ? await trustService.finalizeMaintenance(record.id, actor, response.locals.requestId as string | undefined)
    : record;
  response.status(201).json({ success: true, data: serializeRecord(saved) });
});

export const getMaintenance: RequestHandler = asyncHandler(async (request, response) => {
  const actor = getActor(response);
  const { id } = maintenanceIdSchema.parse(request.params);
  const record = await servicePrisma.maintenanceRecord.findUnique({ where: { id }, include: { parts: true, evidences: { select: { id: true, fileName: true, type: true, mimeType: true, sizeBytes: true, sha256: true, createdAt: true } } } });
  if (record) {
    await vehicleService.accessFor(record.vehicleId, actor);
    response.status(200).json({ success: true, data: serializeRecord(record) });
    return;
  }
  const schedule = await servicePrisma.maintenanceSchedule.findUnique({ where: { id } });
  if (!schedule) throw new AppError(404, "MAINTENANCE_NOT_FOUND", "The requested maintenance does not exist.");
  await vehicleService.accessFor(schedule.vehicleId, actor);
  response.status(200).json({ success: true, data: serializeSchedule(schedule) });
});

export const updateMaintenance: RequestHandler = asyncHandler(async (request, response) => {
  const actor = getActor(response);
  const { id } = maintenanceIdSchema.parse(request.params);
  const input = updateMaintenanceSchema.parse(request.body);
  const record = await servicePrisma.maintenanceRecord.findUnique({ where: { id }, select: { id: true } });
  if (record) {
    await trustService.denyMaintenanceMutation(id, actor, "UPDATE", response.locals.requestId as string | undefined);
  }

  const schedule = await servicePrisma.maintenanceSchedule.findUnique({ where: { id } });
  if (!schedule) throw new AppError(404, "MAINTENANCE_NOT_FOUND", "The requested maintenance does not exist.");
  await requireVehicleServiceAccess(schedule.vehicleId, actor);
  if (schedule.createdByUserId !== actor.id && actor.role !== "SUPER_ADMIN") {
    throw new AppError(403, "FORBIDDEN", "Only the schedule author or a super administrator may edit this schedule.");
  }
  if (input.status === "CANCELLED") {
    throw new AppError(422, "SCHEDULE_CANNOT_BE_CANCELLED", "Schedules are retained; set IN_PROGRESS to pause a schedule instead.");
  }

  const data = {
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.description !== undefined ? { notes: input.description } : {}),
    ...(input.dueDate !== undefined ? { nextDueAt: new Date(input.dueDate) } : {}),
    ...(input.mileageKm !== undefined ? { nextDueMileageKm: input.mileageKm } : {}),
    ...(input.status !== undefined ? { status: input.status === "SCHEDULED" ? "ACTIVE" as const : input.status === "IN_PROGRESS" ? "PAUSED" as const : "COMPLETED" as const } : {})
  };
  if (Object.keys(data).length === 0) throw new AppError(422, "EMPTY_UPDATE", "At least one schedule field must be supplied.");

  const updated = await servicePrisma.$transaction(async (transaction) => {
    const result = await transaction.maintenanceSchedule.updateMany({
      where: { id, updatedAt: schedule.updatedAt, createdByUserId: schedule.createdByUserId },
      data
    });
    if (result.count !== 1) throw new AppError(409, "SCHEDULE_CHANGED", "The schedule changed during this request. Reload it and retry.");
    const current = await transaction.maintenanceSchedule.findUniqueOrThrow({ where: { id } });
    await transaction.auditLog.create({
      data: {
        actorUserId: actor.id,
        vehicleId: schedule.vehicleId,
        action: "UPDATE",
        entityType: "MaintenanceSchedule",
        entityId: id,
        requestId: response.locals.requestId as string | undefined,
        metadata: { changedFields: Object.keys(data), status: current.status }
      }
    });
    return current;
  });

  response.status(200).json({ success: true, data: serializeSchedule(updated) });
});

export const deleteMaintenance: RequestHandler = asyncHandler(async (request, response) => {
  const actor = getActor(response);
  const { id } = maintenanceIdSchema.parse(request.params);
  const record = await servicePrisma.maintenanceRecord.findUnique({ where: { id }, select: { id: true } });
  if (record) {
    await trustService.denyMaintenanceMutation(id, actor, "DELETE", response.locals.requestId as string | undefined);
  }

  const schedule = await servicePrisma.maintenanceSchedule.findUnique({ where: { id } });
  if (!schedule) throw new AppError(404, "MAINTENANCE_NOT_FOUND", "The requested maintenance does not exist.");
  await requireVehicleServiceAccess(schedule.vehicleId, actor);
  await servicePrisma.auditLog.create({
    data: {
      actorUserId: actor.id,
      vehicleId: schedule.vehicleId,
      action: "DELETE",
      entityType: "MaintenanceSchedule",
      entityId: schedule.id,
      requestId: response.locals.requestId as string | undefined,
      metadata: { outcome: "DENIED_APPEND_ONLY" }
    }
  });
  throw new AppError(409, "SCHEDULE_NOT_DELETABLE", "Maintenance schedules are retained. Pause or complete the schedule instead of deleting it.");
});

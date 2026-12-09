import type { MaintenanceExpectation, MaintenanceSchedule, Prisma, PrismaClient } from "../../generated/prisma/client";
import { env } from "../../config/env";
import { evaluatePreventiveReminder } from "../maintenances/preventive-reminders";

export const serviceIdentity = (title: string): string => {
  const normalized = title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  if (!/transmision|transmission|caja|diferencial|freno|direccion/.test(normalized) && /\bcambio\s+(?:de\s+)?aceite\b|\boil\s+change\b/.test(normalized)) return "engine-oil-change";
  return normalized.replace(/^proximo mantenimiento:\s*/, "");
};
type SourcePlan = Pick<MaintenanceExpectation, "name" | "sourceType" | "sourceReference" | "intervalKm" | "intervalDays">;
const sourceAllowed = (schedule: { title: string; sourceType: string; sourceReference: string | null; intervalKm: number | null; intervalDays: number | null }, reviewed: SourcePlan[]) =>
  schedule.sourceType === "OWNER_CUSTOM" || Boolean(schedule.sourceReference && reviewed.some((source) =>
    source.sourceType === schedule.sourceType && source.sourceReference === schedule.sourceReference
    && source.intervalKm === schedule.intervalKm && source.intervalDays === schedule.intervalDays
    && serviceIdentity(source.name) === serviceIdentity(schedule.title)));

export const preventiveOverview = async (db: PrismaClient, vehicleId: string, now = new Date()) => {
  const [vehicle, mileage, schedules, records] = await Promise.all([
    db.vehicle.findUniqueOrThrow({ where: { id: vehicleId }, select: { isSimulated: true, status: true } }),
    db.vehicleMileageLog.findFirst({ where: { vehicleId, recordSource: { not: "SIMULATED" }, inconsistencyDetected: false, recordedAt: { lte: now } }, orderBy: [{ recordedAt: "desc" }, { createdAt: "desc" }], select: { mileageKm: true, recordedAt: true } }),
    db.maintenanceSchedule.findMany({ where: { vehicleId, status: { in: ["ACTIVE", "PAUSED"] } }, orderBy: { createdAt: "desc" }, take: 201 }),
    db.maintenanceRecord.findMany({ where: { vehicleId, status: "COMPLETED", integrityStatus: "FINALIZED", isSimulated: false, OR: [{ performedAt: null }, { performedAt: { lte: now } }] }, orderBy: [{ performedAt: "desc" }, { createdAt: "desc" }], take: 201,
      select: { id: true, title: true, performedAt: true, mileageKm: true, recordSource: true, procedures: { select: { name: true } } } })
  ]);
  const reviewed = schedules.some((schedule) => schedule.sourceType !== "OWNER_CUSTOM" && schedule.sourceReference)
    ? await db.maintenanceExpectation.findMany({ where: { vehicleId, isActive: true, sourceVerifiedAt: { not: null, lte: now } }, take: 200 }) : [];
  const items = schedules.slice(0, 200).map((schedule) => {
    const last = records.find((record) => serviceIdentity(record.title) === serviceIdentity(schedule.title)
      || record.procedures?.some((procedure) => serviceIdentity(procedure.name) === serviceIdentity(schedule.title)));
    // Only owner-configured intervals or a referenced external source can drive a calculation.
    const supported = sourceAllowed(schedule, reviewed);
    const derivedMileage = supported && last?.mileageKm != null && schedule.intervalKm ? last.mileageKm + schedule.intervalKm : null;
    const derivedDate = supported && last?.performedAt && schedule.intervalDays ? new Date(last.performedAt.getTime() + schedule.intervalDays * 86_400_000) : null;
    const nextDueMileageKm = supported ? schedule.nextDueMileageKm ?? derivedMileage : null;
    const nextDueAt = supported ? schedule.nextDueAt ?? derivedDate : null;
    const evaluation = evaluatePreventiveReminder({ dueAt: nextDueAt, dueMileageKm: nextDueMileageKm,
      currentMileageKm: vehicle.isSimulated ? null : mileage?.mileageKm,
      postponedUntil: schedule.postponedUntil, now });
    return {
      scheduleId: schedule.id, title: schedule.title, serviceType: serviceIdentity(schedule.title) === "engine-oil-change" ? "ENGINE_OIL_CHANGE" : "CUSTOM_SERVICE",
      status: vehicle.status === "ARCHIVED" ? "UNKNOWN" : schedule.status === "PAUSED" ? "POSTPONED" : vehicle.isSimulated ? "UNKNOWN" : evaluation.status,
      reason: vehicle.status === "ARCHIVED" ? "Vehículo archivado: no genera alertas automáticas." : vehicle.isSimulated ? "Vehículo de demostración: no genera alertas de mantenimiento real." : !supported ? "Falta una fuente respaldada del intervalo." : evaluation.reason,
      sourceType: schedule.sourceType, sourceName: schedule.sourceName, sourceReference: schedule.sourceReference,
      intervalKm: supported ? schedule.intervalKm : null, intervalDays: supported ? schedule.intervalDays : null,
      nextDueMileageKm, nextDueAt: nextDueAt?.toISOString() ?? null,
      remainingKm: nextDueMileageKm != null && mileage && !vehicle.isSimulated ? nextDueMileageKm - mileage.mileageKm : null,
      lastService: last ? { id: last.id, performedAt: last.performedAt?.toISOString() ?? null, mileageKm: last.mileageKm, recordSource: last.recordSource } : null,
      reminderEnabled: schedule.reminderEnabled && Boolean(schedule.reminderConsentAt), createdByUserId: schedule.createdByUserId
    };
  });
  return { isSimulated: vehicle.isSimulated, isArchived: vehicle.status === "ARCHIVED", currentMileageKm: vehicle.isSimulated ? null : mileage?.mileageKm ?? null,
    mileageRecordedAt: vehicle.isSimulated ? null : mileage?.recordedAt.toISOString() ?? null,
    warningKm: env.PREVENTIVE_WARNING_KM, warningDays: env.PREVENTIVE_WARNING_DAYS,
    missingData: [...(!mileage && !vehicle.isSimulated ? ["Actualizá el kilometraje para revisar tus próximos mantenimientos."] : []),
      ...(!items.length ? ["Configurá un intervalo con su fuente o un plan personalizado para calcular próximos servicios."] : [])],
    items, truncated: schedules.length > 200 || records.length > 200 };
};

/** A new owner plan may derive its initial due point from an already finalized service, without asking the LLM. */
export const initializePreventiveSchedule = async (db: Prisma.TransactionClient, schedule: MaintenanceSchedule) => {
  if (schedule.sourceType !== "OWNER_CUSTOM" || ((!schedule.intervalKm || schedule.nextDueMileageKm !== null) && (!schedule.intervalDays || schedule.nextDueAt !== null))) return schedule;
  const vehicle = await db.vehicle.findUniqueOrThrow({ where: { id: schedule.vehicleId }, select: { isSimulated: true } });
  if (vehicle.isSimulated) return schedule;
  const records = await db.maintenanceRecord.findMany({ where: { vehicleId: schedule.vehicleId, status: "COMPLETED", integrityStatus: "FINALIZED", isSimulated: false, OR: [{ performedAt: null }, { performedAt: { lte: new Date() } }] },
    orderBy: [{ performedAt: "desc" }, { createdAt: "desc" }], take: 200, select: { id: true, title: true, mileageKm: true, performedAt: true, procedures: { select: { name: true } } } });
  const last = records.find((record) => serviceIdentity(record.title) === serviceIdentity(schedule.title) || record.procedures?.some((procedure) => serviceIdentity(procedure.name) === serviceIdentity(schedule.title)));
  const nextKm = schedule.nextDueMileageKm === null && schedule.intervalKm && last?.mileageKm != null ? last.mileageKm + schedule.intervalKm : undefined;
  const nextDate = schedule.nextDueAt === null && schedule.intervalDays && last?.performedAt ? new Date(last.performedAt.getTime() + schedule.intervalDays * 86_400_000) : undefined;
  if (nextKm === undefined && !nextDate) return schedule;
  const result = await db.maintenanceSchedule.update({ where: { id: schedule.id }, data: { ...(nextKm !== undefined ? { nextDueMileageKm: nextKm } : {}), ...(nextDate ? { nextDueAt: nextDate } : {}) } });
  await db.auditLog.create({ data: { actorUserId: schedule.createdByUserId, vehicleId: schedule.vehicleId, action: "UPDATE", entityType: "MaintenanceSchedule", entityId: schedule.id,
    metadata: { initializedFromMaintenanceId: last!.id, deterministic: true, sourceType: "OWNER_CUSTOM" } } });
  return result;
};

/** Notifications are domain decisions. The LLM cannot create/close a service or change due dates. */
export const persistPreventiveAlerts = async (db: PrismaClient, vehicleId: string, overview: Awaited<ReturnType<typeof preventiveOverview>>) => {
  if (overview.isSimulated || overview.isArchived) return;
  const owner = await db.vehicleOwnership.findFirst({ where: { vehicleId, isCurrent: true, userId: { not: null } }, select: { userId: true } });
  if (!owner?.userId) return;
  for (const item of overview.items) {
    if (!item.reminderEnabled || item.createdByUserId !== owner.userId || !["UPCOMING", "OVERDUE"].includes(item.status)) continue;
    const schedule = await db.maintenanceSchedule.findUnique({ where: { id: item.scheduleId } });
    if (!schedule || !schedule.reminderEnabled || !schedule.reminderConsentAt || schedule.status !== "ACTIVE") continue;
    const dedupeKey = `maintenance-reminder:${schedule.id}:${schedule.nextDueAt?.toISOString() ?? "no-date"}:${schedule.nextDueMileageKm ?? "no-mileage"}:${schedule.postponedUntil?.toISOString() ?? "not-postponed"}`;
    const data = { scheduleId: item.scheduleId, status: item.status, sourceType: item.sourceType, agentId: "AG-04", isSimulated: false };
    await db.notification.upsert({ where: { dedupeKey }, create: { userId: owner.userId, vehicleId, type: "MAINTENANCE_DUE",
      title: item.status === "OVERDUE" ? "Mantenimiento vencido" : "Mantenimiento próximo", body: `${item.title}: ${item.reason}. Fuente: ${item.sourceName}.`, data, dedupeKey },
      update: { body: `${item.title}: ${item.reason}. Fuente: ${item.sourceName}.`, data } });
  }
};

/** Called in the SAME transaction that finalizes a real maintenance. No inference from a reception title. */
export const advancePreventiveSchedules = async (db: Prisma.TransactionClient, input: {
  id: string; vehicleId: string; titles: string[]; performedAt: Date | null; mileageKm: number | null; isSimulated: boolean; actorId: string;
}) => {
  if (input.isSimulated) return;
  const schedules = await db.maintenanceSchedule.findMany({ where: { vehicleId: input.vehicleId, status: "ACTIVE" } });
  const reviewed = schedules.some((schedule) => schedule.sourceType !== "OWNER_CUSTOM" && schedule.sourceReference)
    ? await db.maintenanceExpectation.findMany({ where: { vehicleId: input.vehicleId, isActive: true, sourceVerifiedAt: { not: null, lte: new Date() } }, take: 200 }) : [];
  for (const schedule of schedules) {
    if (!input.titles.some((title) => serviceIdentity(title) === serviceIdentity(schedule.title))) continue;
    if (!sourceAllowed(schedule, reviewed)) continue;
    const nextKm = schedule.intervalKm && input.mileageKm != null ? input.mileageKm + schedule.intervalKm : undefined;
    const nextDate = schedule.intervalDays && input.performedAt ? new Date(input.performedAt.getTime() + schedule.intervalDays * 86_400_000) : undefined;
    // Backdated entries and repeated finalizations never move a due point backwards.
    const advanceKm = nextKm !== undefined && (schedule.nextDueMileageKm === null || nextKm > schedule.nextDueMileageKm);
    const advanceDate = nextDate && (!schedule.nextDueAt || nextDate > schedule.nextDueAt);
    if (!advanceKm && !advanceDate) continue;
    const updated = await db.maintenanceSchedule.updateMany({ where: { id: schedule.id, updatedAt: schedule.updatedAt }, data: {
      ...(advanceKm ? { nextDueMileageKm: nextKm } : {}), ...(advanceDate ? { nextDueAt: nextDate } : {})
    } });
    if (!updated.count) continue;
    const alerts = await db.notification.findMany({ where: { vehicleId: input.vehicleId, type: "MAINTENANCE_DUE", data: { path: ["scheduleId"], equals: schedule.id } }, select: { id: true, data: true } });
    for (const alert of alerts) await db.notification.update({ where: { id: alert.id }, data: { data: {
      ...(alert.data as Prisma.InputJsonObject), status: "RESOLVED", resolvedByMaintenanceId: input.id, resolvedAt: new Date().toISOString()
    } } });
    await db.auditLog.create({ data: { actorUserId: input.actorId, vehicleId: input.vehicleId, action: "UPDATE", entityType: "MaintenanceSchedule", entityId: schedule.id,
      metadata: { sourceMaintenanceId: input.id, agentId: "AG-04", deterministic: true, advanceKm, advanceDate: Boolean(advanceDate) } } });
  }
};

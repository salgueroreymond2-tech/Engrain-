import { servicePrisma } from "../../lib/prisma";
import { env } from "../../config/env";

export type PreventiveReminderStatus = "UPCOMING" | "OVERDUE" | "POSTPONED" | "NOT_DUE" | "UNKNOWN";

export type PreventiveReminderInput = {
  dueAt?: Date | null;
  dueMileageKm?: number | null;
  currentMileageKm?: number | null;
  postponedUntil?: Date | null;
  now?: Date;
  warningKm?: number;
  warningDays?: number;
};

/** Deterministic thresholds only. Missing mileage is kept unknown, never estimated. */
export const evaluatePreventiveReminder = (input: PreventiveReminderInput) => {
  const now = input.now ?? new Date();
  if (input.postponedUntil && input.postponedUntil > now) {
    return { status: "POSTPONED" as const, reason: `Pospuesto hasta ${input.postponedUntil.toISOString()}`, dueByDate: false, dueByMileage: false };
  }
  const dueByDate = input.dueAt ? input.dueAt <= now : false;
  const dueByMileage = input.dueMileageKm != null && input.currentMileageKm != null
    ? input.currentMileageKm >= input.dueMileageKm
    : false;
  if (dueByDate || dueByMileage) {
    return { status: "OVERDUE" as const, reason: dueByDate && dueByMileage ? "Venció por fecha y kilometraje" : dueByDate ? "Venció por fecha" : "Alcanzó el kilometraje configurado", dueByDate, dueByMileage };
  }
  const upcomingByDate = input.dueAt ? input.dueAt.getTime() - now.getTime() <= (input.warningDays ?? env.PREVENTIVE_WARNING_DAYS) * 86_400_000 : false;
  const upcomingByMileage = input.dueMileageKm != null && input.currentMileageKm != null
    ? input.dueMileageKm - input.currentMileageKm <= (input.warningKm ?? env.PREVENTIVE_WARNING_KM)
    : false;
  if (upcomingByDate || upcomingByMileage) {
    return { status: "UPCOMING" as const, reason: upcomingByDate && upcomingByMileage ? "Próximo por fecha y kilometraje" : upcomingByDate ? "Próximo por fecha" : "Próximo por kilometraje", dueByDate, dueByMileage };
  }
  if (!input.dueAt && input.dueMileageKm == null) {
    return { status: "UNKNOWN" as const, reason: "Falta configurar fecha o kilometraje de referencia", dueByDate, dueByMileage };
  }
  if (input.dueMileageKm != null && input.currentMileageKm == null && !upcomingByDate) {
    return { status: "UNKNOWN" as const, reason: "No hay una lectura de kilometraje válida para evaluar el recordatorio", dueByDate, dueByMileage };
  }
  return { status: "NOT_DUE" as const, reason: "Aún no alcanza la fecha ni el kilometraje configurado", dueByDate, dueByMileage };
};
export const recalculateSchedulesForCompletedService = async (input: {
  vehicleId: string; title: string; performedAt: Date | null; mileageKm: number | null; actorUserId: string; requestId?: string;
}) => {
  const schedules = await servicePrisma.maintenanceSchedule.findMany({
    where: { vehicleId: input.vehicleId, status: "ACTIVE", title: { equals: input.title, mode: "insensitive" }, OR: [{ intervalKm: { not: null } }, { intervalDays: { not: null } }] }
  });
  for (const schedule of schedules) {
    const nextDueAt = schedule.intervalDays && input.performedAt
      ? new Date(input.performedAt.getTime() + schedule.intervalDays * 86_400_000)
      : undefined;
    const nextDueMileageKm = schedule.intervalKm && input.mileageKm != null
      ? input.mileageKm + schedule.intervalKm
      : undefined;
    if (!nextDueAt && nextDueMileageKm === undefined) continue;
    const data = { ...(nextDueAt ? { nextDueAt } : {}), ...(nextDueMileageKm !== undefined ? { nextDueMileageKm } : {}) };
    const updated = await servicePrisma.maintenanceSchedule.updateMany({ where: { id: schedule.id, updatedAt: schedule.updatedAt }, data });
    if (updated.count === 1) {
      await servicePrisma.auditLog.create({ data: {
        actorUserId: input.actorUserId, vehicleId: input.vehicleId, action: "UPDATE", entityType: "MaintenanceSchedule", entityId: schedule.id,
        requestId: input.requestId, metadata: { recalculatedFromCompletedMaintenance: true, maintenanceTitle: input.title, updatedFields: Object.keys(data) }
      } });
    }
  }
};

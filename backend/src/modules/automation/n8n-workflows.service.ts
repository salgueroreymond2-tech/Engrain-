import type { PrismaClient } from "../../generated/prisma/client";
import { servicePrisma } from "../../lib/prisma";
import { evaluatePreventiveReminder } from "../maintenances/preventive-reminders";

const MAX_BATCH = 1_000;
const reminderDedupeKey = (schedule: { id: string; nextDueAt: Date | null; nextDueMileageKm: number | null; postponedUntil: Date | null }) =>
  `maintenance-reminder:${schedule.id}:${schedule.nextDueAt?.toISOString() ?? "no-date"}:${schedule.nextDueMileageKm ?? "no-mileage"}:${schedule.postponedUntil?.toISOString() ?? "not-postponed"}`;

const workflowRunAudit = async (db: PrismaClient, workflowId: string, summary: Record<string, number | string>) => {
  await db.auditLog.create({
    data: {
      action: "CREATE",
      entityType: "N8nWorkflowRun",
      entityId: workflowId,
      metadata: summary
    }
  });
};

export class N8nWorkflowsService {
  constructor(private readonly db: PrismaClient = servicePrisma) {}

  async runMaintenanceReminders(now = new Date()) {
    const schedules = await this.db.maintenanceSchedule.findMany({
      where: { status: "ACTIVE", reminderEnabled: true, reminderConsentAt: { not: null } },
      select: { id: true, vehicleId: true, createdByUserId: true, title: true, sourceName: true, sourceType: true, nextDueAt: true, nextDueMileageKm: true, postponedUntil: true },
      orderBy: { updatedAt: "asc" },
      take: MAX_BATCH
    });
    const vehicleIds = [...new Set(schedules.map((schedule) => schedule.vehicleId))];
    const [ownerships, mileageLogs] = vehicleIds.length ? await Promise.all([
      this.db.vehicleOwnership.findMany({ where: { vehicleId: { in: vehicleIds }, isCurrent: true }, select: { vehicleId: true, userId: true } }),
      this.db.vehicleMileageLog.findMany({
        where: { vehicleId: { in: vehicleIds }, recordSource: { not: "SIMULATED" }, inconsistencyDetected: false },
        select: { vehicleId: true, mileageKm: true, recordedAt: true, createdAt: true },
        orderBy: [{ recordedAt: "desc" }, { createdAt: "desc" }],
        take: MAX_BATCH
      })
    ]) : [[], []];
    const ownerByVehicle = new Map(ownerships.map((ownership) => [ownership.vehicleId, ownership.userId]));
    const mileageByVehicle = new Map<string, number>();
    for (const log of mileageLogs) if (!mileageByVehicle.has(log.vehicleId)) mileageByVehicle.set(log.vehicleId, log.mileageKm);

    let candidates = 0;
    let created = 0;
    let skipped = 0;
    let errors = 0;
    for (const schedule of schedules) {
      const ownerId = ownerByVehicle.get(schedule.vehicleId);
      if (!ownerId || ownerId !== schedule.createdByUserId) { skipped += 1; continue; }
      const evaluation = evaluatePreventiveReminder({
        dueAt: schedule.nextDueAt,
        dueMileageKm: schedule.nextDueMileageKm,
        currentMileageKm: mileageByVehicle.get(schedule.vehicleId),
        postponedUntil: schedule.postponedUntil,
        now
      });
      if (evaluation.status !== "UPCOMING" && evaluation.status !== "OVERDUE") { skipped += 1; continue; }
      candidates += 1;
      const dedupeKey = reminderDedupeKey(schedule);
      try {
        const existing = await this.db.notification.findUnique({ where: { dedupeKey }, select: { id: true } });
        await this.db.notification.upsert({
          where: { dedupeKey },
          create: {
            userId: ownerId,
            vehicleId: schedule.vehicleId,
            type: "MAINTENANCE_DUE",
            title: evaluation.status === "OVERDUE" ? "Recordatorio de mantenimiento vencido" : "Mantenimiento próximo",
            body: `${schedule.title}: ${evaluation.reason}. Referencia: ${schedule.sourceName}.`,
            data: { scheduleId: schedule.id, status: evaluation.status, sourceType: schedule.sourceType },
            dedupeKey
          },
          update: {}
        });
        if (!existing) created += 1;
      } catch {
        errors += 1;
      }
    }
    const result = { scanned: schedules.length, candidates, notificationsCreated: created, skipped, errors, truncated: schedules.length === MAX_BATCH };
    await workflowRunAudit(this.db, "WF-01", {
      outcome: errors ? "PARTIAL" : "COMPLETED",
      scanned: result.scanned,
      candidates,
      notificationsCreated: created,
      skipped,
      errors,
      truncated: result.truncated ? 1 : 0
    });
    return result;
  }

  async runWorkOrderStatusNotifications(now = new Date()) {
    const events = await this.db.n8nWorkflowEvent.findMany({
      where: { eventType: "WORK_ORDER_STATUS_CHANGED", deliveryStatus: "PENDING", nextAttemptAt: { lte: now }, attemptCount: { lt: 12 } },
      select: { id: true, entityId: true, status: true, attemptCount: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: MAX_BATCH
    });
    const workOrders = await this.db.workOrder.findMany({
      where: { id: { in: [...new Set(events.map((event) => event.entityId))] } },
      select: { id: true, reference: true, vehicleId: true, vehicle: { select: { ownerships: { where: { isCurrent: true }, select: { userId: true } } } } }
    });
    const orderById = new Map(workOrders.map((order) => [order.id, order]));
    let created = 0;
    let skipped = 0;
    let errors = 0;
    for (const event of events) {
      const order = orderById.get(event.entityId);
      const status = event.status;
      const owners = (order?.vehicle.ownerships ?? []).filter((owner): owner is typeof owner & { userId: string } => owner.userId !== null);
      try {
        if (!order || !owners.length) {
          skipped += 1;
        } else {
          for (const owner of owners) {
            const dedupeKey = `work-order-status:${event.id}:${owner.userId}`;
          const existing = await this.db.notification.findUnique({ where: { dedupeKey }, select: { id: true } });
          await this.db.notification.upsert({
            where: { dedupeKey },
            create: {
              userId: owner.userId,
              vehicleId: order.vehicleId,
              type: "WORK_ORDER_UPDATE",
              title: `Actualización de orden ${order.reference}`,
              body: `El estado de la orden cambió a ${status}.`,
              data: { workOrderId: order.id, status, changedAt: event.createdAt.toISOString() },
              dedupeKey
            },
            update: {}
          });
          if (!existing) created += 1;
          }
        }
        await this.db.n8nWorkflowEvent.update({ where: { id: event.id }, data: { deliveryStatus: "COMPLETED", processedAt: now, lastErrorCode: null } });
      } catch {
        errors += 1;
        const attemptCount = event.attemptCount + 1;
        await this.db.n8nWorkflowEvent.update({
          where: { id: event.id },
          data: {
            attemptCount,
            deliveryStatus: attemptCount >= 12 ? "FAILED" : "PENDING",
            nextAttemptAt: new Date(now.getTime() + Math.min(60 * 60 * 1_000, 30_000 * (2 ** event.attemptCount))),
            lastErrorCode: "WORK_ORDER_NOTIFICATION_FAILED"
          }
        });
      }
    }
    const result = { scanned: events.length, statusChanges: events.length, notificationsCreated: created, skipped, errors, truncated: events.length === MAX_BATCH };
    await workflowRunAudit(this.db, "WF-02", {
      outcome: errors ? "PARTIAL" : "COMPLETED",
      scanned: result.scanned,
      statusChanges: result.statusChanges,
      notificationsCreated: created,
      skipped,
      errors,
      truncated: result.truncated ? 1 : 0
    });
    return result;
  }

  async runDeletionRequestNotifications(now = new Date()) {
    const events = await this.db.n8nWorkflowEvent.findMany({
      where: { eventType: { in: ["PRIVACY_REQUEST_CREATED", "PRIVACY_REQUEST_REVIEWED"] }, deliveryStatus: "PENDING", nextAttemptAt: { lte: now }, attemptCount: { lt: 12 } },
      select: { id: true, entityId: true, eventType: true, status: true, attemptCount: true },
      orderBy: { createdAt: "asc" },
      take: MAX_BATCH
    });
    const eventRequests = await this.db.privacyRequest.findMany({
      where: { id: { in: [...new Set(events.map((event) => event.entityId))] }, type: "DELETION" },
      select: { id: true, subjectUserId: true },
      take: MAX_BATCH
    });
    const requestById = new Map(eventRequests.map((request) => [request.id, request]));
    const pendingRequests = await this.db.privacyRequest.findMany({
      where: { type: "DELETION", status: "UNDER_REVIEW", createdAt: { lte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1_000) } },
      select: { id: true, status: true, createdAt: true },
      orderBy: { createdAt: "asc" },
      take: MAX_BATCH
    });
    const administrators = await this.db.user.findMany({ where: { role: "SUPER_ADMIN", isActive: true }, select: { id: true }, take: 100 });
    let created = 0;
    let skipped = 0;
    let errors = 0;
    const weekMs = 7 * 24 * 60 * 60 * 1_000;
    for (const event of events) {
      const request = requestById.get(event.entityId);
      try {
        if (!request) {
          skipped += 1;
        } else if (event.eventType === "PRIVACY_REQUEST_CREATED") {
          for (const administrator of administrators) {
            const dedupeKey = `privacy-deletion:new:${request.id}:${administrator.id}`;
            const existing = await this.db.notification.findUnique({ where: { dedupeKey }, select: { id: true } });
            await this.db.notification.upsert({
              where: { dedupeKey },
              create: {
                userId: administrator.id,
                type: "SYSTEM",
                title: "Nueva solicitud de eliminación de cuenta",
                body: "Se recibió una solicitud de eliminación que requiere revisión administrativa.",
                data: { privacyRequestId: request.id, status: event.status, actionRequired: true },
                dedupeKey
              },
              update: {}
            });
            if (!existing) created += 1;
          }
        } else if (request.subjectUserId && ["APPROVED", "REJECTED"].includes(event.status)) {
          const dedupeKey = `privacy-request-status:${request.id}:${event.status}`;
          const existing = await this.db.notification.findUnique({ where: { dedupeKey }, select: { id: true } });
          if (existing) {
            skipped += 1;
          } else {
            await this.db.notification.create({
              data: {
                userId: request.subjectUserId,
                type: "SYSTEM",
                title: "Actualización de solicitud de privacidad",
                body: event.status === "APPROVED" ? "La solicitud fue aprobada para continuar con revisión controlada. La aprobación no confirma que la cuenta haya sido eliminada." : "La solicitud fue rechazada. Consulta el Centro de privacidad para revisar su estado.",
                data: { privacyRequestId: request.id, status: event.status, deletionPerformedByWorkflow: false },
                dedupeKey
              }
            });
            created += 1;
          }
        }
        await this.db.n8nWorkflowEvent.update({ where: { id: event.id }, data: { deliveryStatus: "COMPLETED", processedAt: now, lastErrorCode: null } });
      } catch {
        errors += 1;
        const attemptCount = event.attemptCount + 1;
        await this.db.n8nWorkflowEvent.update({
          where: { id: event.id },
          data: {
            attemptCount,
            deliveryStatus: attemptCount >= 12 ? "FAILED" : "PENDING",
            nextAttemptAt: new Date(now.getTime() + Math.min(60 * 60 * 1_000, 30_000 * (2 ** event.attemptCount))),
            lastErrorCode: "PRIVACY_NOTIFICATION_FAILED"
          }
        });
      }
    }
    for (const request of pendingRequests) {
      const ageWeeks = Math.floor((now.getTime() - request.createdAt.getTime()) / weekMs);
      const dedupeKey = `privacy-deletion:reminder:${request.id}:week-${ageWeeks}`;
      for (const administrator of administrators) {
        try {
          const recipientDedupeKey = `${dedupeKey}:${administrator.id}`;
          const existing = await this.db.notification.findUnique({ where: { dedupeKey: recipientDedupeKey }, select: { id: true } });
          await this.db.notification.upsert({
            where: { dedupeKey: recipientDedupeKey },
            create: { userId: administrator.id, type: "SYSTEM", title: "Solicitud de eliminación pendiente de revisión", body: "Una solicitud sigue pendiente de revisión administrativa. Revisa el Centro de privacidad.", data: { privacyRequestId: request.id, status: request.status, actionRequired: true }, dedupeKey: recipientDedupeKey },
            update: {}
          });
          if (!existing) created += 1;
        } catch {
          errors += 1;
        }
      }
    }
    const result = { scanned: events.length, remindersScanned: pendingRequests.length, notificationsCreated: created, skipped, errors, truncated: events.length === MAX_BATCH || pendingRequests.length === MAX_BATCH, destructiveActions: 0 };
    await workflowRunAudit(this.db, "WF-03", {
      outcome: errors ? "PARTIAL" : "COMPLETED",
      scanned: result.scanned,
      notificationsCreated: created,
      skipped,
      errors,
      truncated: result.truncated ? 1 : 0,
      destructiveActions: 0
    });
    return result;
  }
}

export const n8nWorkflowsService = new N8nWorkflowsService();

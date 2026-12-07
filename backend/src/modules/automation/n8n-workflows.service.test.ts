import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "../../generated/prisma/client";
import { N8nWorkflowsService } from "./n8n-workflows.service";

const makeDb = () => ({
  maintenanceSchedule: { findMany: vi.fn() },
  vehicleOwnership: { findMany: vi.fn() },
  vehicleMileageLog: { findMany: vi.fn() },
  workOrder: { findMany: vi.fn() },
  privacyRequest: { findMany: vi.fn() },
  n8nWorkflowEvent: { findMany: vi.fn(), update: vi.fn() },
  user: { findMany: vi.fn() },
  notification: { findUnique: vi.fn(), upsert: vi.fn(), create: vi.fn() },
  auditLog: { create: vi.fn() }
});

describe("n8n workflow backend operations", () => {
  let db: ReturnType<typeof makeDb>;
  let service: N8nWorkflowsService;

  beforeEach(() => {
    vi.clearAllMocks();
    db = makeDb();
    service = new N8nWorkflowsService(db as unknown as PrismaClient);
    db.maintenanceSchedule.findMany.mockResolvedValue([]);
    db.vehicleOwnership.findMany.mockResolvedValue([]);
    db.vehicleMileageLog.findMany.mockResolvedValue([]);
    db.workOrder.findMany.mockResolvedValue([]);
    db.privacyRequest.findMany.mockResolvedValue([]);
    db.n8nWorkflowEvent.findMany.mockResolvedValue([]);
    db.n8nWorkflowEvent.update.mockResolvedValue({});
    db.user.findMany.mockResolvedValue([]);
    db.notification.findUnique.mockResolvedValue(null);
    db.notification.upsert.mockResolvedValue({ id: "notification-1" });
    db.notification.create.mockResolvedValue({ id: "notification-1" });
    db.auditLog.create.mockResolvedValue({ id: "audit-1" });
  });

  it("creates one consented, due maintenance notification and remains idempotent on retry", async () => {
    const now = new Date("2026-12-07T12:00:00.000Z");
    db.maintenanceSchedule.findMany.mockResolvedValue([{
      id: "schedule-a", vehicleId: "vehicle-a", createdByUserId: "owner-a", title: "Cambio de aceite", sourceName: "Intervalo personalizado", sourceType: "OWNER_CUSTOM",
      nextDueAt: new Date("2026-12-12T12:00:00.000Z"), nextDueMileageKm: null, postponedUntil: null
    }]);
    db.vehicleOwnership.findMany.mockResolvedValue([{ vehicleId: "vehicle-a", userId: "owner-a" }]);
    db.notification.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: "notification-1" });

    const first = await service.runMaintenanceReminders(now);
    const second = await service.runMaintenanceReminders(now);

    expect(first).toMatchObject({ candidates: 1, notificationsCreated: 1, errors: 0 });
    expect(second).toMatchObject({ candidates: 1, notificationsCreated: 0, errors: 0 });
    expect(db.notification.upsert).toHaveBeenCalledTimes(2);
    expect(db.notification.upsert.mock.calls[0][0].create).toMatchObject({ userId: "owner-a", vehicleId: "vehicle-a", type: "MAINTENANCE_DUE" });
    expect(db.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ entityId: "WF-01" }) }));
  });

  it("delivers an actual work-order status event and marks the outbox event complete", async () => {
    db.n8nWorkflowEvent.findMany.mockResolvedValue([{ id: "event-a", entityId: "order-a", status: "COMPLETED", attemptCount: 0, createdAt: new Date() }]);
    db.workOrder.findMany.mockResolvedValue([{ id: "order-a", reference: "WO-100", vehicleId: "vehicle-a", vehicle: { ownerships: [{ userId: "owner-a" }] } }]);

    const result = await service.runWorkOrderStatusNotifications();

    expect(result).toMatchObject({ statusChanges: 1, notificationsCreated: 1, errors: 0 });
    expect(db.notification.upsert.mock.calls[0][0].create).toMatchObject({ userId: "owner-a", type: "WORK_ORDER_UPDATE", data: { workOrderId: "order-a", status: "COMPLETED", changedAt: expect.any(String) } });
    expect(db.n8nWorkflowEvent.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "event-a" }, data: expect.objectContaining({ deliveryStatus: "COMPLETED" }) }));
  });

  it("records a bounded retry without marking a failed notification complete", async () => {
    db.n8nWorkflowEvent.findMany.mockResolvedValue([{ id: "event-a", entityId: "order-a", status: "IN_PROGRESS", attemptCount: 2, createdAt: new Date() }]);
    db.workOrder.findMany.mockResolvedValue([{ id: "order-a", reference: "WO-100", vehicleId: "vehicle-a", vehicle: { ownerships: [{ userId: "owner-a" }] } }]);
    db.notification.upsert.mockRejectedValue(new Error("synthetic persistence failure"));

    const result = await service.runWorkOrderStatusNotifications(new Date("2026-12-07T12:00:00.000Z"));

    expect(result.errors).toBe(1);
    expect(db.n8nWorkflowEvent.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ deliveryStatus: "PENDING", attemptCount: 3, lastErrorCode: "WORK_ORDER_NOTIFICATION_FAILED" }) }));
  });

  it("notifies administrators for deletion requests and never performs deletion", async () => {
    db.n8nWorkflowEvent.findMany.mockResolvedValue([{ id: "event-a", entityId: "privacy-a", eventType: "PRIVACY_REQUEST_CREATED", status: "UNDER_REVIEW", attemptCount: 0 }]);
    db.privacyRequest.findMany.mockResolvedValueOnce([{ id: "privacy-a", subjectUserId: "owner-a" }]).mockResolvedValueOnce([]);
    db.user.findMany.mockResolvedValue([{ id: "admin-a" }]);

    const result = await service.runDeletionRequestNotifications();

    expect(result).toMatchObject({ notificationsCreated: 1, destructiveActions: 0, errors: 0 });
    expect(db.notification.upsert.mock.calls[0][0].create).toMatchObject({ userId: "admin-a", type: "SYSTEM", data: { privacyRequestId: "privacy-a", status: "UNDER_REVIEW", actionRequired: true } });
    expect(db.n8nWorkflowEvent.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ deliveryStatus: "COMPLETED" }) }));
    expect(db.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ entityId: "WF-03", metadata: expect.objectContaining({ destructiveActions: 0 }) }) }));
  });
});

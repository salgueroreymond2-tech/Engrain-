import { describe, expect, it, vi } from "vitest";
import type { MaintenanceSchedule, Prisma, PrismaClient } from "../../generated/prisma/client";
import { advancePreventiveSchedules, initializePreventiveSchedule, persistPreventiveAlerts, preventiveOverview, serviceIdentity } from "./contextual.preventive";
import { evaluatePreventiveReminder } from "../maintenances/preventive-reminders";

const schedule = () => ({ id: "schedule-1", vehicleId: "vehicle-1", createdByUserId: "owner-1", title: "Cambio de aceite", nextDueAt: null, nextDueMileageKm: null, intervalKm: 8_000, intervalDays: null, sourceType: "OWNER_CUSTOM", sourceName: "Plan personalizado", sourceReference: null, reminderEnabled: true, reminderConsentAt: new Date(), status: "ACTIVE", postponedUntil: null, updatedAt: new Date() });
const fixture = () => {
  const db = {
    vehicle: { findUniqueOrThrow: vi.fn().mockResolvedValue({ isSimulated: false }) },
    vehicleMileageLog: { findFirst: vi.fn().mockResolvedValue({ mileageKm: 46_900, recordedAt: new Date("2026-12-08T12:00:00Z") }) },
    maintenanceSchedule: { findMany: vi.fn().mockResolvedValue([schedule()]), findUnique: vi.fn().mockResolvedValue(schedule()), updateMany: vi.fn().mockResolvedValue({ count: 1 }), update: vi.fn().mockResolvedValue({ ...schedule(), nextDueMileageKm: 48_000 }) },
    maintenanceRecord: { findMany: vi.fn().mockResolvedValue([{ id: "service-1", title: "Cambio de aceite del motor", mileageKm: 40_000, performedAt: new Date("2026-09-01T12:00:00Z"), recordSource: "OWNER_DECLARED" }]) },
    maintenanceExpectation: { findMany: vi.fn().mockResolvedValue([]) },
    vehicleOwnership: { findFirst: vi.fn().mockResolvedValue({ userId: "owner-1" }) },
    notification: { upsert: vi.fn(), findMany: vi.fn().mockResolvedValue([{ id: "notice-1", data: { scheduleId: "schedule-1", status: "OVERDUE" } }]), update: vi.fn() },
    auditLog: { create: vi.fn() }
  };
  return { db, client: db as unknown as PrismaClient };
};

describe("AG-04 preventive domain calculations", () => {
  it("derives 48,000 km from a recorded 40,000 km change and an explicit 8,000 km custom interval", async () => {
    const { client } = fixture();
    const overview = await preventiveOverview(client, "vehicle-1");
    expect(overview.items[0]).toMatchObject({ nextDueMileageKm: 48_000, remainingKm: 1_100, sourceType: "OWNER_CUSTOM", serviceType: "ENGINE_OIL_CHANGE" });
    expect(evaluatePreventiveReminder({ dueMileageKm: 48_000, currentMileageKm: 46_900, warningKm: 1_500 }).status).toBe("UPCOMING");
    expect(evaluatePreventiveReminder({ dueMileageKm: 48_000, currentMileageKm: 46_900, warningKm: 500 }).status).toBe("NOT_DUE");
  });
  it("does not treat the vehicle default zero as a known odometer reading", async () => {
    const { db, client } = fixture(); db.vehicleMileageLog.findFirst.mockResolvedValue(null);
    const result = await preventiveOverview(client, "vehicle-1");
    expect(result.currentMileageKm).toBeNull(); expect(result.items[0].status).toBe("UNKNOWN");
    expect(result.missingData[0]).toContain("Actualizá el kilometraje");
  });
  it("keeps a genuine zero reading known", async () => {
    const { db, client } = fixture(); db.vehicleMileageLog.findFirst.mockResolvedValue({ mileageKm: 0, recordedAt: new Date() });
    expect((await preventiveOverview(client, "vehicle-1")).currentMileageKm).toBe(0);
  });
  it("does not invent an interval if the plan has none", async () => {
    const { db, client } = fixture(); db.maintenanceSchedule.findMany.mockResolvedValue([{ ...schedule(), intervalKm: null }]);
    expect((await preventiveOverview(client, "vehicle-1")).items[0]).toMatchObject({ status: "UNKNOWN", nextDueMileageKm: null });
  });
  it("rejects an unsupported manufacturer interval without a source", async () => {
    const { db, client } = fixture(); db.maintenanceSchedule.findMany.mockResolvedValue([{ ...schedule(), sourceType: "MANUFACTURER_PLAN", nextDueMileageKm: 47_000 }]);
    expect((await preventiveOverview(client, "vehicle-1")).items[0]).toMatchObject({ status: "UNKNOWN", nextDueMileageKm: null });
  });
  it("never generates real notifications for a simulated vehicle", async () => {
    const { db, client } = fixture(); db.vehicle.findUniqueOrThrow.mockResolvedValue({ isSimulated: true });
    await persistPreventiveAlerts(client, "vehicle-1", await preventiveOverview(client, "vehicle-1"));
    expect(db.notification.upsert).not.toHaveBeenCalled();
  });
  it("does not treat a pasted URL as a reviewed manufacturer plan", async () => {
    const { db, client } = fixture();
    const plan = { ...schedule(), sourceType: "MANUFACTURER_PLAN", sourceReference: "https://example.test/manual", nextDueMileageKm: 47_000 };
    db.maintenanceSchedule.findMany.mockResolvedValue([plan]);
    expect((await preventiveOverview(client, "vehicle-1")).items[0].status).toBe("UNKNOWN");
    db.maintenanceExpectation.findMany.mockResolvedValue([{ name: "Cambio de aceite", sourceType: plan.sourceType, sourceReference: plan.sourceReference, intervalKm: plan.intervalKm, intervalDays: plan.intervalDays }]);
    expect((await preventiveOverview(client, "vehicle-1")).items[0].status).toBe("UPCOMING");
  });
  it("requires both consent and the plan creator's current ownership", async () => {
    const { db, client } = fixture(); db.maintenanceSchedule.findMany.mockResolvedValue([{ ...schedule(), nextDueMileageKm: 47_000 }]);
    const overview = await preventiveOverview(client, "vehicle-1");
    db.vehicleOwnership.findFirst.mockResolvedValue({ userId: "new-owner" });
    await persistPreventiveAlerts(client, "vehicle-1", overview); expect(db.notification.upsert).not.toHaveBeenCalled();
    db.vehicleOwnership.findFirst.mockResolvedValue({ userId: "owner-1" });
    db.maintenanceSchedule.findUnique.mockResolvedValue({ ...schedule(), reminderConsentAt: null });
    await persistPreventiveAlerts(client, "vehicle-1", overview); expect(db.notification.upsert).not.toHaveBeenCalled();
  });
  it("does not create reminders after the owner archives a vehicle", async () => {
    const { db, client } = fixture(); db.vehicle.findUniqueOrThrow.mockResolvedValue({ isSimulated: false, status: "ARCHIVED" });
    const result = await preventiveOverview(client, "vehicle-1");
    await persistPreventiveAlerts(client, "vehicle-1", result);
    expect(result.isArchived).toBe(true); expect(result.items[0].status).toBe("UNKNOWN"); expect(db.notification.upsert).not.toHaveBeenCalled();
  });
  it("uses the same unique alert key for retries and n8n", async () => {
    const { db, client } = fixture(); const plan = { ...schedule(), nextDueMileageKm: 47_000 };
    db.maintenanceSchedule.findMany.mockResolvedValue([plan]); db.maintenanceSchedule.findUnique.mockResolvedValue(plan);
    const overview = await preventiveOverview(client, "vehicle-1");
    await persistPreventiveAlerts(client, "vehicle-1", overview); await persistPreventiveAlerts(client, "vehicle-1", overview);
    expect(db.notification.upsert.mock.calls.map(([query]) => query.where.dedupeKey)).toEqual(["maintenance-reminder:schedule-1:no-date:47000:not-postponed", "maintenance-reminder:schedule-1:no-date:47000:not-postponed"]);
  });
  it("advances a completed oil service and resolves the old alert inside its transaction", async () => {
    const { db } = fixture();
    await advancePreventiveSchedules(db as unknown as Prisma.TransactionClient, { id: "completed-1", vehicleId: "vehicle-1", titles: ["Cambio de aceite del motor"], mileageKm: 48_000, performedAt: new Date(), actorId: "mechanic-1", isSimulated: false });
    expect(db.maintenanceSchedule.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { nextDueMileageKm: 56_000 } }));
    expect(db.notification.update).toHaveBeenCalledWith(expect.objectContaining({ data: { data: expect.objectContaining({ status: "RESOLVED", resolvedByMaintenanceId: "completed-1" }) } }));
  });
  it("does not infer completed oil work from unrelated parts or roll a due point backwards", async () => {
    const { db } = fixture(); const input = { id: "old-service", vehicleId: "vehicle-1", titles: ["Pastillas de frenos"], mileageKm: 1_000, performedAt: new Date(), actorId: "mechanic-1", isSimulated: false };
    await advancePreventiveSchedules(db as unknown as Prisma.TransactionClient, input); expect(db.maintenanceSchedule.updateMany).not.toHaveBeenCalled();
    db.maintenanceSchedule.findMany.mockResolvedValue([{ ...schedule(), nextDueMileageKm: 48_000 }]);
    await advancePreventiveSchedules(db as unknown as Prisma.TransactionClient, { ...input, titles: ["Cambio de aceite"] }); expect(db.maintenanceSchedule.updateMany).not.toHaveBeenCalled();
    expect(serviceIdentity("Cambio de aceite de transmisión")).not.toBe(serviceIdentity("Cambio de aceite del motor"));
  });
  it("initializes a new custom interval from finalized history so existing maintenance screens share the same due point", async () => {
    const { db } = fixture();
    const result = await initializePreventiveSchedule(db as unknown as Prisma.TransactionClient, schedule() as unknown as MaintenanceSchedule);
    expect(result.nextDueMileageKm).toBe(48_000);
    expect(db.auditLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ metadata: expect.objectContaining({ initializedFromMaintenanceId: "service-1", deterministic: true }) }) }));
  });
  it("preserves an explicitly configured due point and leaves missing history unknown", async () => {
    const { db } = fixture(); const configured = { ...schedule(), nextDueMileageKm: 50_000 } as unknown as MaintenanceSchedule;
    expect(await initializePreventiveSchedule(db as unknown as Prisma.TransactionClient, configured)).toEqual(configured);
    expect(db.maintenanceSchedule.update).not.toHaveBeenCalled();
    db.maintenanceRecord.findMany.mockResolvedValue([]);
    const unknown = schedule() as unknown as MaintenanceSchedule;
    expect(await initializePreventiveSchedule(db as unknown as Prisma.TransactionClient, unknown)).toEqual(unknown);
    expect(db.maintenanceSchedule.update).not.toHaveBeenCalled();
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const { auditMock, historyAuditMock } = vi.hoisted(() => ({ auditMock: vi.fn(), historyAuditMock: vi.fn() }));

vi.mock("../../lib/prisma", () => ({ servicePrisma: {} }));
vi.mock("../../shared/services/audit.service", () => ({ writeAudit: auditMock }));
vi.mock("../trust-engine/vehicle-history-audit.service", () => ({ VehicleHistoryAuditService: { append: historyAuditMock, verify: vi.fn() } }));
vi.mock("../trust-engine/trust-engine.service", () => ({ authorizeVehicleRead: vi.fn(), FraudSignalService: { record: vi.fn() }, WorkshopIdentityService: { status: vi.fn() } }));
vi.mock("../vehicles/vehicle.service", () => ({ vehicleService: { accessFor: vi.fn() } }));

import { evaluateMileageInconsistency, trustService } from "./trust.service";

describe("mileage consistency evaluation", () => {
  it("does not flag a forward mileage reading", () => {
    expect(evaluateMileageInconsistency(72_000, 72_450)).toEqual({ detected: false, reason: undefined });
  });

  it("requests review for a lower reading without assigning fraud or blame", () => {
    const result = evaluateMileageInconsistency(72_450, 71_000);

    expect(result.detected).toBe(true);
    expect(result.reason).toContain("review is required");
    expect(result.reason?.toLowerCase()).not.toContain("fraud");
  });
});

describe("completed work order maintenance transaction", () => {
  beforeEach(() => { vi.resetAllMocks(); });

  const input = {
    workOrderId: "work-order-1", vehicleId: "vehicle-1", workshopId: "workshop-1", organizationId: "org-1",
    actor: { id: "mechanic-1", role: "MECHANIC" as const }, title: "Oil service", performedAt: new Date("2026-12-03T10:00:00Z"),
    items: [{ id: "item-1", type: "PROCEDURE" as const, status: "COMPLETED", description: "Oil and filter replacement", quantity: 1, partNumber: null, unitPriceCents: 45000, completedAt: new Date("2026-12-03T09:30:00Z") }],
    evidenceIds: ["evidence-1"]
  };

  it("requires completed work before creating a maintenance record", async () => {
    const transaction = { maintenanceRecord: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn() } };
    await expect(trustService.createCompletedWorkOrderMaintenance(transaction as never, { ...input, items: [], evidenceIds: [] }))
      .rejects.toMatchObject({ code: "NO_COMPLETED_WORK", statusCode: 422 });
    expect(transaction.maintenanceRecord.create).not.toHaveBeenCalled();
  });

  it("reuses only a single already-finalized linked record", async () => {
    const existing = { id: "maintenance-1", status: "COMPLETED", integrityStatus: "FINALIZED" };
    const transaction = { maintenanceRecord: { findMany: vi.fn().mockResolvedValue([existing]), create: vi.fn() } };
    await expect(trustService.createCompletedWorkOrderMaintenance(transaction as never, input)).resolves.toEqual({ maintenance: existing, created: false });
    expect(transaction.maintenanceRecord.create).not.toHaveBeenCalled();
  });

  it("creates one linked record and attaches the order evidence transactionally", async () => {
    const draft = { id: "maintenance-1", vehicleId: input.vehicleId, version: 1, recordSource: "WORKSHOP_RECORDED", title: input.title, description: null, performedAt: input.performedAt, mileageKm: null, createdByUserId: input.actor.id, organizationId: input.organizationId, parts: [], procedures: [{ name: input.items[0].description, description: null, completedAt: input.items[0].completedAt }] };
    const finalized = { ...draft, status: "COMPLETED", integrityStatus: "FINALIZED", procedures: [{ name: "Oil and filter replacement", description: null, completedAt: input.items[0].completedAt }], parts: [], evidences: [{ id: "evidence-1" }] };
    const transaction = {
      maintenanceRecord: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn().mockResolvedValue(draft), updateMany: vi.fn().mockResolvedValue({ count: 1 }), findUniqueOrThrow: vi.fn().mockResolvedValue(finalized) },
      serviceEvidence: { findMany: vi.fn().mockResolvedValue([{ id: "evidence-1", sha256: "a".repeat(64) }]), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      vehicleEvent: { create: vi.fn().mockResolvedValue({ id: "event-1" }) }
    };
    await expect(trustService.createCompletedWorkOrderMaintenance(transaction as never, input)).resolves.toMatchObject({ maintenance: finalized, created: true });
    expect(transaction.maintenanceRecord.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ workOrderId: input.workOrderId, vehicleId: input.vehicleId, organizationId: input.organizationId, procedures: { create: [{ name: input.items[0].description, completedAt: input.items[0].completedAt }] } }) }));
    expect(transaction.serviceEvidence.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { maintenanceRecordId: "maintenance-1" } }));
    expect(transaction.vehicleEvent.create).toHaveBeenCalledTimes(2);
  });
});

import type { NextFunction, Request, RequestHandler, Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { servicePrismaMock, vehicleServiceMock, trustServiceMock } = vi.hoisted(() => ({
  servicePrismaMock: {
    maintenanceRecord: { findUnique: vi.fn(), findMany: vi.fn() },
    maintenanceSchedule: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), updateMany: vi.fn(), findUniqueOrThrow: vi.fn() },
    vehicle: { findUnique: vi.fn() },
    vehicleAccessGrant: { findFirst: vi.fn(), findMany: vi.fn() },
    organizationMember: { findFirst: vi.fn(), findMany: vi.fn() },
    workshop: { findUnique: vi.fn() },
    workOrder: { findUnique: vi.fn() },
    auditLog: { create: vi.fn() },
    $transaction: vi.fn()
  },
  vehicleServiceMock: { list: vi.fn(), accessFor: vi.fn() },
  trustServiceMock: { createMaintenance: vi.fn(), finalizeMaintenance: vi.fn(), denyMaintenanceMutation: vi.fn() }
}));

vi.mock("../../lib/prisma", () => ({ servicePrisma: servicePrismaMock }));
vi.mock("../vehicles/vehicle.service", () => ({ vehicleService: vehicleServiceMock }));
vi.mock("../trust/trust.service", () => ({ trustService: trustServiceMock }));

import { AppError } from "../../shared/errors/app-error";
import { createMaintenance, deleteMaintenance, getMaintenance } from "./maintenance.controller";

const cuid = `c${"b".repeat(24)}`;

const invoke = async (handler: RequestHandler, options: {
  actor: { id: string; role: string; sessionId: string };
  body?: unknown;
  params?: Record<string, string>;
  query?: Record<string, string>;
}) => new Promise<{ status?: number; body?: unknown; error?: unknown }>((resolve) => {
  const response = {
    locals: { auth: options.actor, requestId: "request-test" },
    statusCode: undefined as number | undefined,
    status(code: number) { this.statusCode = code; return this; },
    json(body: unknown) { resolve({ status: this.statusCode ?? 200, body }); }
  } as unknown as Response;
  const request = {
    body: options.body ?? {},
    params: options.params ?? {},
    query: options.query ?? {}
  } as unknown as Request;
  const next = ((error?: unknown) => resolve({ error })) as NextFunction;
  handler(request, response, next);
});

describe("maintenance compatibility controller", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vehicleServiceMock.accessFor.mockResolvedValue("OWNER");
    servicePrismaMock.auditLog.create.mockResolvedValue({ id: "audit-1" });
    servicePrismaMock.maintenanceSchedule.findMany.mockResolvedValue([]);
    servicePrismaMock.$transaction.mockImplementation((callback: (client: typeof servicePrismaMock) => unknown) => callback(servicePrismaMock));
  });

  it("records owner completion as declared history and finalizes through Trust Service", async () => {
    const draft = {
      id: cuid,
      vehicleId: cuid,
      createdByUserId: "owner-1",
      status: "IN_PROGRESS",
      title: "Oil service",
      category: null,
      description: "Owner-declared service",
      performedAt: new Date("2026-11-22T12:00:00.000Z"),
      mileageKm: 45000,
      responsibleType: null,
      responsibleLabel: null,
      laborCostCents: null,
      currency: null,
      createdAt: new Date("2026-11-22T12:00:00.000Z"),
      updatedAt: new Date("2026-11-22T12:00:00.000Z"),
      finalizedAt: null,
      recordSource: "OWNER_DECLARED",
      integrityStatus: "DRAFT",
      evidenceStatus: "NONE",
      identityStatus: "DECLARED",
      isSimulated: false,
      version: 1,
      workOrderId: null,
      workshopId: null,
      supersedesId: null,
      correctionReason: null,
      parts: [],
      evidences: []
    };
    const finalRecord = { ...draft, status: "COMPLETED", integrityStatus: "FINALIZED", finalizedAt: draft.performedAt };
    trustServiceMock.createMaintenance.mockResolvedValue(draft);
    trustServiceMock.finalizeMaintenance.mockResolvedValue(finalRecord);

    const result = await invoke(createMaintenance, {
      actor: { id: "owner-1", role: "VEHICLE_OWNER", sessionId: "session-1" },
      body: {
        vehicleId: cuid,
        title: "Oil service",
        description: "Owner-declared service",
        status: "COMPLETED",
        completedAt: "2026-11-22T12:00:00.000Z",
        mileageKm: 45000
      }
    });

    expect(result.status).toBe(201);
    expect(trustServiceMock.createMaintenance).toHaveBeenCalledWith(cuid, expect.objectContaining({ role: "VEHICLE_OWNER" }), expect.objectContaining({
      recordSource: "OWNER_DECLARED",
      status: "IN_PROGRESS",
      evidenceIds: [],
      parts: []
    }), "request-test");
    expect(trustServiceMock.finalizeMaintenance).toHaveBeenCalledWith(cuid, expect.objectContaining({ id: "owner-1" }), "request-test");
    expect((result.body as { data: { recordSource: string; integrityStatus: string } }).data).toMatchObject({
      recordSource: "OWNER_DECLARED",
      integrityStatus: "FINALIZED"
    });
  });

  it("refuses maintenance writes when the actor has only VIEW access", async () => {
    vehicleServiceMock.accessFor.mockResolvedValue("VIEW");

    const result = await invoke(createMaintenance, {
      actor: { id: "mechanic-1", role: "MECHANIC", sessionId: "session-1" },
      body: { vehicleId: cuid, title: "Oil service", status: "IN_PROGRESS" }
    });

    expect(result.error).toBeInstanceOf(AppError);
    expect((result.error as AppError).statusCode).toBe(403);
    expect(trustServiceMock.createMaintenance).not.toHaveBeenCalled();
  });

  it("saves a schedule and its audit in the same transaction", async () => {
    servicePrismaMock.maintenanceSchedule.create.mockResolvedValue({
      id: cuid, vehicleId: cuid, createdByUserId: 'owner-1', title: 'Servicio programado',
      nextDueAt: new Date('2027-01-15T12:00:00.000Z'), nextDueMileageKm: null, status: 'ACTIVE',
      createdAt: new Date('2026-11-24T12:00:00.000Z'), updatedAt: new Date('2026-11-24T12:00:00.000Z')
    });
    const result = await invoke(createMaintenance, {
      actor: { id: 'owner-1', role: 'VEHICLE_OWNER', sessionId: 'session-1' },
      body: { vehicleId: cuid, title: 'Servicio programado', dueDate: '2027-01-15T12:00:00.000Z', status: 'SCHEDULED' }
    });
    expect(result.status).toBe(201);
    expect(servicePrismaMock.$transaction).toHaveBeenCalledOnce();
    expect(servicePrismaMock.auditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ entityType: 'MaintenanceSchedule', entityId: cuid }) });
    expect((result.body as { data: { recordType: string; status: string } }).data).toMatchObject({ recordType: 'MAINTENANCE_SCHEDULE', status: 'SCHEDULED' });
  });

  it("does not expose workshop part costs to vehicle owners", async () => {
    servicePrismaMock.maintenanceRecord.findUnique.mockResolvedValue({
      id: cuid, vehicleId: cuid, createdByUserId: "mechanic-1", status: "COMPLETED", title: "Brake service", description: null,
      performedAt: new Date(), mileageKm: null, createdAt: new Date(), updatedAt: new Date(), finalizedAt: new Date(),
      recordSource: "WORKSHOP_RECORDED", integrityStatus: "FINALIZED", evidenceStatus: "NONE", identityStatus: "ORGANIZATION_IDENTIFIED",
      isSimulated: false, version: 1, workOrderId: null, workshopId: null, parts: [{ id: "part-1", name: "Brake pads", partNumber: "BP-1", quantity: 1, unitCostCents: 25000 }],
      procedures: [], evidences: [], workOrder: null, workshop: { name: "Workshop" }, organization: { name: "Workshop Org" }, createdBy: { name: "Mechanic" }
    });
    const result = await invoke(getMaintenance, { actor: { id: "owner-1", role: "VEHICLE_OWNER", sessionId: "session-1" }, params: { id: cuid } });
    expect(result.status).toBe(200);
    expect((result.body as { data: { parts: Array<Record<string, unknown>> } }).data.parts[0]).not.toHaveProperty("unitCostCents");
  });

  it("audits and rejects deletion of a maintenance record", async () => {
    servicePrismaMock.maintenanceRecord.findUnique.mockResolvedValue({ id: cuid });
    trustServiceMock.denyMaintenanceMutation.mockRejectedValue(new AppError(409, "AUDITED_RECORD_IMMUTABLE", "Use a correction."));

    const result = await invoke(deleteMaintenance, {
      actor: { id: "owner-1", role: "VEHICLE_OWNER", sessionId: "session-1" },
      params: { id: cuid }
    });

    expect(trustServiceMock.denyMaintenanceMutation).toHaveBeenCalledWith(cuid, expect.objectContaining({ id: "owner-1" }), "DELETE", "request-test");
    expect(result.error).toBeInstanceOf(AppError);
    expect((result.error as AppError).statusCode).toBe(409);
  });
});

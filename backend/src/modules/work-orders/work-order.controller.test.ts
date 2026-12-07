import type { NextFunction, Request, Response, RequestHandler } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { servicePrismaMock, vehicleServiceMock, trustServiceMock } = vi.hoisted(() => ({
  servicePrismaMock: {
    workshop: { findUnique: vi.fn() },
    organizationMember: { findFirst: vi.fn(), findMany: vi.fn() },
    vehicleAccessGrant: { findFirst: vi.fn(), findMany: vi.fn() },
    workOrder: { findMany: vi.fn(), create: vi.fn(), findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), updateMany: vi.fn() },
    workOrderLineItem: { findMany: vi.fn(), deleteMany: vi.fn(), create: vi.fn(), update: vi.fn() },
    auditLog: { create: vi.fn() },
    n8nWorkflowEvent: { create: vi.fn() },
    $transaction: vi.fn(),
    $queryRaw: vi.fn()
  },
  vehicleServiceMock: { list: vi.fn(), accessFor: vi.fn() },
  trustServiceMock: { createCompletedWorkOrderMaintenance: vi.fn() }
}));

vi.mock("../../lib/prisma", () => ({ servicePrisma: servicePrismaMock }));
vi.mock("../vehicles/vehicle.service", () => ({ vehicleService: vehicleServiceMock }));
vi.mock("../trust/trust.service", () => ({ trustService: trustServiceMock }));

import { AppError } from "../../shared/errors/app-error";
import { createWorkOrder, listWorkOrders, previewReception, updateWorkOrder } from "./work-order.controller";
import { receptionPreviewSchema } from "./work-order.schemas";

const cuid = `c${"a".repeat(24)}`;
const workshopCuid = `c${"d".repeat(24)}`;
const idempotencyKey = 'c92da981-55cb-4cc1-8d91-e74b1c04c3ac';

const invoke = async (handler: RequestHandler, options: {
  actor: { id: string; role: string; sessionId: string };
  body?: unknown;
  params?: Record<string, string>;
  query?: Record<string, string>;
}) => new Promise<{ status?: number; body?: unknown; error?: unknown }>((resolve) => {
  const response = {
    locals: { auth: options.actor, requestId: "request-test" },
    status(code: number) { this.statusCode = code; return this; },
    json(body: unknown) { resolve({ status: this.statusCode ?? 200, body }); },
    statusCode: undefined as number | undefined
  } as unknown as Response;
  const request = {
    body: options.body ?? {},
    params: options.params ?? {},
    query: options.query ?? {}
  } as unknown as Request;
  const next = ((error?: unknown) => resolve({ error })) as NextFunction;
  handler(request, response, next);
});

describe("work-order controller authorization", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    servicePrismaMock.$transaction.mockImplementation((callback: (client: typeof servicePrismaMock) => unknown) => callback(servicePrismaMock));
    servicePrismaMock.auditLog.create.mockResolvedValue({ id: "audit-1" });
    servicePrismaMock.$queryRaw.mockResolvedValue([]);
    servicePrismaMock.workshop.findUnique.mockResolvedValue({
      id: workshopCuid,
      organizationId: "org-a",
      isActive: true,
      organization: { id: "org-a", type: "WORKSHOP", isActive: true }
    });
    servicePrismaMock.organizationMember.findFirst.mockResolvedValue({ id: "membership-a" });
    servicePrismaMock.organizationMember.findMany.mockResolvedValue([{
      organizationId: "org-a",
      organization: { workshop: { id: workshopCuid, isActive: true } }
    }]);
    servicePrismaMock.vehicleAccessGrant.findFirst.mockResolvedValue({ id: "grant-a" });
    vehicleServiceMock.accessFor.mockResolvedValue("SERVICE");
    vehicleServiceMock.list.mockResolvedValue([{ id: cuid }]);
  });

  it("creates using schema fields and audits the workshop-scoped action", async () => {
    servicePrismaMock.workOrder.create.mockResolvedValue({
      id: cuid,
      reference: "WO-test",
      vehicleId: cuid,
      workshopId: workshopCuid,
      organizationId: "org-a",
      createdByUserId: "mechanic-1",
      status: "DRAFT",
      title: "Oil service",
      description: null,
      openedAt: new Date("2026-11-22T12:00:00.000Z"),
      closedAt: null,
      createdAt: new Date("2026-11-22T12:00:00.000Z"),
      updatedAt: new Date("2026-11-22T12:00:00.000Z")
    });

    const result = await invoke(createWorkOrder, {
      actor: { id: "mechanic-1", role: "MECHANIC", sessionId: "session-1" },
      body: { vehicleId: cuid, workshopId: workshopCuid, title: "Oil service" }
    });

    expect(result.status).toBe(201);
    expect(servicePrismaMock.workOrder.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        vehicleId: cuid,
        workshopId: workshopCuid,
        organizationId: "org-a",
        createdByUserId: "mechanic-1",
        title: "Oil service",
        status: "DRAFT",
        reference: expect.stringMatching(/^WO-/)
      })
    });
    expect(servicePrismaMock.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: "CREATE", entityType: "WorkOrder", organizationId: "org-a" })
    });
    expect((result.body as { data: { createdById: string } }).data.createdById).toBe("mechanic-1");
  });

  it("does not create a work order for a user without membership in the selected workshop", async () => {
    servicePrismaMock.organizationMember.findFirst.mockResolvedValue(null);

    const result = await invoke(createWorkOrder, {
      actor: { id: "mechanic-1", role: "MECHANIC", sessionId: "session-1" },
      body: { vehicleId: cuid, workshopId: workshopCuid, title: "Oil service" }
    });

    expect(result.error).toBeInstanceOf(AppError);
    expect((result.error as AppError).statusCode).toBe(404);
    expect(servicePrismaMock.workOrder.create).not.toHaveBeenCalled();
  });

  it("prepares an audited draft without creating an order", async () => {
    const result = await invoke(previewReception, {
      actor: { id: "mechanic-1", role: "MECHANIC", sessionId: "session-1" },
      body: { vehicleId: cuid, workshopId: workshopCuid, reason: "Ruido al frenar" }
    });
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ data: { agentId: "AG-13", requiresApproval: true, draft: { status: "DRAFT", vehicleId: cuid } } });
    expect(servicePrismaMock.workOrder.create).not.toHaveBeenCalled();
    expect(servicePrismaMock.auditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ entityType: "ReceptionPreview", organizationId: "org-a" }) });
  });

  it("returns the original draft when the same reception is retried", async () => {
    servicePrismaMock.workOrder.findUnique.mockResolvedValue({
      id: cuid, vehicleId: cuid, workshopId: workshopCuid, organizationId: 'org-a', createdByUserId: 'mechanic-1',
      title: 'Revisión', description: 'Ruido', status: 'DRAFT'
    });
    const result = await invoke(createWorkOrder, { actor: { id: 'mechanic-1', role: 'MECHANIC', sessionId: 'session-1' }, body: { vehicleId: cuid, workshopId: workshopCuid, title: 'Revisión', description: 'Ruido', status: 'DRAFT', idempotencyKey } });
    expect(result.status).toBe(200);
    expect(servicePrismaMock.workOrder.create).not.toHaveBeenCalled();
    expect(servicePrismaMock.auditLog.create).not.toHaveBeenCalled();
  });

  it("rejects reuse of a reception key with changed data", async () => {
    servicePrismaMock.workOrder.findUnique.mockResolvedValue({
      id: cuid, vehicleId: cuid, workshopId: workshopCuid, organizationId: 'org-a', createdByUserId: 'mechanic-1',
      title: 'Otro servicio', description: null, status: 'DRAFT'
    });
    const result = await invoke(createWorkOrder, { actor: { id: 'mechanic-1', role: 'MECHANIC', sessionId: 'session-1' }, body: { vehicleId: cuid, workshopId: workshopCuid, title: 'Revisión', status: 'DRAFT', idempotencyKey } });
    expect(result.error).toMatchObject({ code: 'IDEMPOTENCY_KEY_CONFLICT' });
    expect(servicePrismaMock.workOrder.create).not.toHaveBeenCalled();
  });

  it("resolves a concurrent duplicate using the existing draft", async () => {
    const duplicate = Object.assign(new Error('duplicate'), { code: 'P2002' });
    servicePrismaMock.$transaction.mockRejectedValue(duplicate);
    servicePrismaMock.workOrder.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({
      id: cuid, vehicleId: cuid, workshopId: workshopCuid, organizationId: 'org-a', createdByUserId: 'mechanic-1',
      title: 'Revisión', description: null, status: 'DRAFT'
    });
    const result = await invoke(createWorkOrder, { actor: { id: 'mechanic-1', role: 'MECHANIC', sessionId: 'session-1' }, body: { vehicleId: cuid, workshopId: workshopCuid, title: 'Revisión', status: 'DRAFT', idempotencyKey } });
    expect(result.status).toBe(200);
    expect(servicePrismaMock.workOrder.findUnique).toHaveBeenCalledTimes(2);
  });

  it("rejects reception when workshop membership is missing", async () => {
    servicePrismaMock.organizationMember.findFirst.mockResolvedValue(null);
    const result = await invoke(previewReception, {
      actor: { id: "mechanic-1", role: "MECHANIC", sessionId: "session-1" },
      body: { vehicleId: cuid, workshopId: workshopCuid, reason: "Ruido al frenar" }
    });
    expect(result.error).toBeInstanceOf(AppError);
    expect(servicePrismaMock.auditLog.create).not.toHaveBeenCalled();
    expect(servicePrismaMock.workOrder.create).not.toHaveBeenCalled();
  });

  it("rejects invalid reception input and a vehicle without service permission", async () => {
    expect(receptionPreviewSchema.safeParse({ vehicleId: cuid, reason: "x", extra: true }).success).toBe(false);
    vehicleServiceMock.accessFor.mockResolvedValue("VIEW");
    const result = await invoke(previewReception, {
      actor: { id: "mechanic-1", role: "MECHANIC", sessionId: "session-1" },
      body: { vehicleId: cuid, workshopId: workshopCuid, reason: "Ruido al frenar" }
    });
    expect(result.error).toMatchObject({ code: "VEHICLE_SERVICE_GRANT_REQUIRED" });
    expect(servicePrismaMock.auditLog.create).not.toHaveBeenCalled();
    expect(servicePrismaMock.workOrder.create).not.toHaveBeenCalled();
  });

  it("infers the sole authorized workshop for the frontend reception flow", async () => {
    vehicleServiceMock.accessFor.mockResolvedValue("OWNER");
    servicePrismaMock.workOrder.create.mockResolvedValue({
      id: cuid,
      reference: "WO-test",
      vehicleId: cuid,
      workshopId: workshopCuid,
      organizationId: "org-a",
      createdByUserId: "mechanic-1",
      status: "IN_PROGRESS",
      title: "Reception",
      description: null,
      openedAt: new Date(),
      closedAt: null,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    const result = await invoke(createWorkOrder, {
      actor: { id: "mechanic-1", role: "MECHANIC", sessionId: "session-1" },
      body: { vehicleId: cuid, title: "Reception", status: "IN_PROGRESS" }
    });

    expect(result.status).toBe(201);
    expect(servicePrismaMock.workOrder.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ workshopId: workshopCuid, organizationId: "org-a" })
    });
  });

  it("scopes list queries to active workshop organizations and drops inaccessible rows", async () => {
    servicePrismaMock.workOrder.findMany.mockResolvedValue([
      { id: "order-a", vehicleId: cuid, organizationId: "org-a", createdByUserId: "mechanic-1" },
      { id: "order-b", vehicleId: "vehicle-b", organizationId: "org-b", createdByUserId: "mechanic-2" }
    ]);
    servicePrismaMock.organizationMember.findFirst.mockImplementation(({ where }: { where: { organizationId: string } }) =>
      where.organizationId === "org-a" ? { id: "membership-a" } : null
    );

    const result = await invoke(listWorkOrders, {
      actor: { id: "mechanic-1", role: "MECHANIC", sessionId: "session-1" }
    });

    expect(servicePrismaMock.workOrder.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ organizationId: { in: ["org-a"] } })
    }));
    expect((result.body as { data: Array<{ id: string }> }).data.map((row) => row.id)).toEqual(["order-a"]);
  });

  it("closes and links one maintenance record within the transaction", async () => {
    const order = {
      id: cuid, vehicleId: cuid, workshopId: workshopCuid, organizationId: "org-a", createdByUserId: "mechanic-1",
      status: "IN_PROGRESS", title: "Oil service", description: "Oil change", updatedAt: new Date(), closedAt: new Date(),
      completionMileageKm: 12000, receptionMileageKm: 11000,
      items: [{ id: "item-1", type: "PROCEDURE", status: "COMPLETED", description: "Oil and filter change", quantity: 1, partNumber: null, unitPriceCents: 0, completedAt: new Date() }],
      evidences: [], maintenanceRecords: []
    };
    servicePrismaMock.workOrder.findUnique.mockResolvedValue(order);
    servicePrismaMock.workOrder.findUniqueOrThrow.mockResolvedValueOnce(order).mockResolvedValue({ ...order, status: "COMPLETED", closedAt: new Date() });
    servicePrismaMock.workOrder.updateMany.mockResolvedValue({ count: 1 });
    trustServiceMock.createCompletedWorkOrderMaintenance.mockResolvedValue({ created: true, maintenance: { id: "maintenance-1" } });

    const result = await invoke(updateWorkOrder, {
      actor: { id: "mechanic-1", role: "MECHANIC", sessionId: "session-1" },
      params: { id: cuid },
      body: { status: "COMPLETED", completionMileageKm: 12000 }
    });

    expect(result.error).toBeUndefined();
    expect(servicePrismaMock.$queryRaw).toHaveBeenCalled();
    expect(trustServiceMock.createCompletedWorkOrderMaintenance).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      workOrderId: cuid, vehicleId: cuid, organizationId: "org-a", evidenceIds: [], mileageKm: 12000
    }));
    expect(servicePrismaMock.workOrder.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "COMPLETED", closedByUserId: "mechanic-1" }) }));
  });

  it("does not create maintenance when an order is cancelled", async () => {
    const order = { id: cuid, vehicleId: cuid, organizationId: "org-a", status: "IN_PROGRESS", title: "Inspection", updatedAt: new Date(), items: [], evidences: [], maintenanceRecords: [] };
    servicePrismaMock.workOrder.findUnique.mockResolvedValue(order);
    servicePrismaMock.workOrder.findUniqueOrThrow.mockResolvedValueOnce(order).mockResolvedValue({ ...order, status: "CANCELLED" });
    servicePrismaMock.workOrder.updateMany.mockResolvedValue({ count: 1 });
    const result = await invoke(updateWorkOrder, { actor: { id: "mechanic-1", role: "MECHANIC", sessionId: "session-1" }, params: { id: cuid }, body: { status: "CANCELLED" } });
    expect(result.error).toBeUndefined();
    expect(trustServiceMock.createCompletedWorkOrderMaintenance).not.toHaveBeenCalled();
  });
});

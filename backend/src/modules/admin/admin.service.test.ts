import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    user: { count: vi.fn(), findMany: vi.fn() },
    organization: { count: vi.fn(), findMany: vi.fn() },
    workshop: { count: vi.fn() },
    vehicle: { count: vi.fn() },
    workOrder: { count: vi.fn() },
    maintenanceRecord: { count: vi.fn() },
    aIDecisionLog: { count: vi.fn() },
    auditLog: { findMany: vi.fn() },
    $transaction: vi.fn()
  }
}));

vi.mock("../../lib/prisma", () => ({ prisma: prismaMock }));

import { AppError } from "../../shared/errors/app-error";
import { AdminService } from "./admin.service";

const admin = { id: "admin-1", role: "SUPER_ADMIN" as const };

describe("AdminService", () => {
  const service = new AdminService();
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.user.count.mockResolvedValue(8);
    prismaMock.organization.count.mockResolvedValue(3);
    prismaMock.workshop.count.mockResolvedValue(2);
    prismaMock.vehicle.count.mockResolvedValue(12);
    prismaMock.workOrder.count.mockResolvedValue(4);
    prismaMock.maintenanceRecord.count.mockResolvedValue(5);
    prismaMock.aIDecisionLog.count.mockResolvedValue(6);
    prismaMock.auditLog.findMany.mockResolvedValue([]);
    prismaMock.$transaction.mockImplementation((operations: Promise<unknown>[]) => Promise.all(operations));
  });

  it("requires the platform administrator role before querying global counts", async () => {
    await expect(service.overview({ id: "owner-1", role: "VEHICLE_OWNER" })).rejects.toBeInstanceOf(AppError);
    expect(prismaMock.user.count).not.toHaveBeenCalled();
  });

  it("returns only aggregate metrics and catalog availability evidence", async () => {
    prismaMock.user.count.mockResolvedValueOnce(8).mockResolvedValueOnce(7).mockResolvedValueOnce(1);
    prismaMock.workshop.count.mockResolvedValueOnce(2).mockResolvedValueOnce(1);
    prismaMock.vehicle.count.mockResolvedValueOnce(12).mockResolvedValueOnce(10).mockResolvedValueOnce(2);
    prismaMock.workOrder.count.mockResolvedValueOnce(4).mockResolvedValueOnce(3);
    prismaMock.aIDecisionLog.count.mockResolvedValueOnce(6).mockResolvedValueOnce(1);
    const result = await service.overview(admin);
    expect(result.metrics.users).toEqual({ total: 8, active: 7, inactive: 1 });
    expect(result.metrics.vehicles).toEqual({ total: 12, real: 10, simulated: 2 });
    expect(result.metrics.ai).toMatchObject({ loggedExecutions: 6, failedExecutions: 1, registeredAgents: 9, plannedAgents: 28 });
    expect(result.metrics.workflows).toMatchObject({ catalogEntries: 11, verifiedExecutions: 0, evidenceAvailable: false });
  });

  it("does not select password hashes or authentication secrets for user listings", async () => {
    prismaMock.user.count.mockResolvedValue(0);
    prismaMock.user.findMany.mockResolvedValue([]);
    const result = await service.users(admin, { page: 1, limit: 25 });
    expect(result.pagination.total).toBe(0);
    const selection = prismaMock.user.findMany.mock.calls[0][0].select;
    expect(selection).not.toHaveProperty("passwordHash");
    expect(selection).not.toHaveProperty("sessions");
    expect(selection).not.toHaveProperty("authSessions");
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findTransfer: vi.fn(), findUser: vi.fn(), transaction: vi.fn(), lock: vi.fn(), pending: vi.fn(), releaseOwner: vi.fn(), newOwner: vi.fn(), accept: vi.fn(), revokeGrants: vi.fn(), revokePassports: vi.fn(), revokeShares: vi.fn(), createEvent: vi.fn(), history: vi.fn(), audit: vi.fn() }));
vi.mock("../../lib/prisma", () => ({ prisma: { vehicleTransfer: { findUnique: mocks.findTransfer }, user: { findUnique: mocks.findUser }, $transaction: mocks.transaction } }));
vi.mock("../../shared/services/audit.service", () => ({ writeAudit: mocks.audit }));
vi.mock("../trust-engine/vehicle-history-audit.service", () => ({ VehicleHistoryAuditService: { append: mocks.history } }));
vi.mock("../vehicles/vehicle.service", () => ({ vehicleService: { accessFor: vi.fn() } }));

import { transferService } from "./transfer.service";

describe("Transferencia y permisos de diagnóstico", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.findTransfer.mockResolvedValue({ id: "transfer-1", vehicleId: "vehicle-1", recipientEmail: "new@example.invalid", toUserId: "new-owner", status: "PENDING", expiresAt: new Date(Date.now() + 60_000) });
    mocks.findUser.mockResolvedValue({ email: "new@example.invalid", isActive: true });
    mocks.pending.mockResolvedValue({ id: "transfer-1" });
    mocks.accept.mockResolvedValue({ id: "transfer-1", status: "ACCEPTED" });
    mocks.createEvent.mockResolvedValue({ id: "event-1" });
    mocks.transaction.mockImplementation(async (callback) => callback({ $queryRaw: mocks.lock, $executeRaw: mocks.revokeShares,
      vehicleTransfer: { findFirst: mocks.pending, update: mocks.accept }, vehicleOwnership: { updateMany: mocks.releaseOwner, create: mocks.newOwner },
      vehicleAccessGrant: { updateMany: mocks.revokeGrants }, vehiclePassport: { updateMany: mocks.revokePassports }, vehicleEvent: { create: mocks.createEvent } }));
  });

  it("revoca permisos de informes al aceptar la transferencia", async () => {
    await transferService.accept("transfer-1", { id: "new-owner", role: "VEHICLE_OWNER" });
    expect(mocks.lock).toHaveBeenCalledOnce();
    expect(mocks.revokeShares).toHaveBeenCalledOnce();
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ action: "TRANSFER_COMPLETED" }), expect.anything());
  });

  it("rechaza una aceptación concurrente antes de modificar la titularidad", async () => {
    mocks.pending.mockResolvedValue(null);
    await expect(transferService.accept("transfer-1", { id: "new-owner", role: "VEHICLE_OWNER" })).rejects.toMatchObject({ code: "TRANSFER_NOT_PENDING" });
    expect(mocks.releaseOwner).not.toHaveBeenCalled();
    expect(mocks.revokeShares).not.toHaveBeenCalled();
  });
});

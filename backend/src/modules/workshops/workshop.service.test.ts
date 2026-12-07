import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const tx = {
    organization: { update: vi.fn() },
    workshop: { update: vi.fn() },
    organizationMember: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), update: vi.fn(), create: vi.fn() }
  };
  return {
    tx,
    prisma: {
      workshop: { findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn(), create: vi.fn(), findUnique: vi.fn() },
      organizationMember: { findFirst: vi.fn(), findMany: vi.fn() },
      user: { findFirst: vi.fn() },
      vehicleAccessGrant: { findMany: vi.fn() },
      $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx))
    },
    audit: vi.fn()
  };
});

vi.mock("../../lib/prisma", () => ({ prisma: mocks.prisma }));
vi.mock("../../shared/services/audit.service", () => ({ writeAudit: mocks.audit }));

import { AppError } from "../../shared/errors/app-error";
import { workshopService } from "./workshop.service";

const workshop = {
  id: "workshop-1",
  organizationId: "org-1",
  name: "Taller Uno",
  phone: null,
  address: null,
  isActive: true,
  createdAt: new Date("2026-01-01T00:00:00Z"),
  updatedAt: new Date("2026-01-01T00:00:00Z"),
  organization: { id: "org-1", type: "WORKSHOP", isActive: true, name: "Taller Uno", taxId: "CR-1" }
};

describe("workshopService real profile and membership", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.workshop.findFirst.mockResolvedValue(workshop);
    mocks.prisma.$transaction.mockImplementation(async (callback) => callback(mocks.tx));
  });

  it("lists only active workshop memberships for the signed-in user", async () => {
    mocks.prisma.organizationMember.findMany.mockResolvedValue([{ organization: { workshop: { ...workshop, organization: undefined }, taxId: "CR-1" } }]);

    const result = await workshopService.listMine({ id: "mechanic-1", role: "MECHANIC" });

    expect(mocks.prisma.organizationMember.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ userId: "mechanic-1", status: "ACTIVE", role: { in: ["WORKSHOP_ADMIN", "MECHANIC"] } })
    }));
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: "workshop-1", taxId: "CR-1" });
  });

  it("does not reveal a workshop to a user without an active membership", async () => {
    mocks.prisma.organizationMember.findFirst.mockResolvedValue(null);
    await expect(workshopService.getById("workshop-1", { id: "other-user", role: "MECHANIC" }))
      .rejects.toMatchObject({ statusCode: 404, code: "WORKSHOP_NOT_FOUND" });
  });

  it("requires an administrator before changing a workshop profile", async () => {
    mocks.prisma.organizationMember.findFirst.mockResolvedValue(null);
    await expect(workshopService.update("workshop-1", { id: "mechanic-1", role: "MECHANIC" }, { name: "Taller Renombrado" }))
      .rejects.toBeInstanceOf(AppError);
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });

  it("updates organization and workshop fields in one transaction and audits the change", async () => {
    mocks.prisma.organizationMember.findFirst.mockResolvedValue({ id: "membership-1" });
    mocks.tx.organization.update.mockResolvedValue({});
    mocks.tx.workshop.update.mockResolvedValue({ ...workshop, name: "Taller Nuevo", organization: { ...workshop.organization, name: "Taller Nuevo" } });

    const result = await workshopService.update("workshop-1", { id: "admin-1", role: "WORKSHOP_ADMIN" }, { name: "Taller Nuevo", phone: null }, "request-1");

    expect(mocks.tx.organization.update).toHaveBeenCalledWith({ where: { id: "org-1" }, data: { name: "Taller Nuevo", phone: null } });
    expect(mocks.tx.workshop.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "workshop-1" }, data: { name: "Taller Nuevo", phone: null } }));
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ action: "UPDATE", entityType: "Workshop", requestId: "request-1" }), mocks.tx);
    expect(result).toMatchObject({ id: "workshop-1", name: "Taller Nuevo", taxId: "CR-1" });
  });

  it("adds only an existing active account as a mechanic and returns an active duplicate idempotently", async () => {
    mocks.prisma.organizationMember.findFirst.mockResolvedValue({ id: "membership-admin" });
    mocks.prisma.user.findFirst.mockResolvedValue({ id: "mechanic-1", name: "Mecánico", email: "m@example.test", role: "MECHANIC" });
    mocks.tx.organizationMember.findUnique.mockResolvedValue({ id: "existing", status: "ACTIVE", role: "MECHANIC" });
    mocks.tx.organizationMember.findUniqueOrThrow.mockResolvedValue({
      id: "existing", organizationId: "org-1", userId: "mechanic-1", role: "MECHANIC", status: "ACTIVE",
      joinedAt: new Date("2026-01-01T00:00:00Z"), updatedAt: new Date("2026-01-01T00:00:00Z"),
      user: { name: "Mecánico", email: "m@example.test" }
    });

    const result = await workshopService.addMember("workshop-1", { id: "admin-1", role: "WORKSHOP_ADMIN" }, "m@example.test");

    expect(result).toMatchObject({ id: "existing", role: "MECHANIC", active: true });
    expect(mocks.tx.organizationMember.create).not.toHaveBeenCalled();
    expect(mocks.audit).not.toHaveBeenCalled();
  });

  it("does not create a workshop account or grant membership by email alone", async () => {
    mocks.prisma.organizationMember.findFirst.mockResolvedValue({ id: "membership-admin" });
    mocks.prisma.user.findFirst.mockResolvedValue(null);

    await expect(workshopService.addMember("workshop-1", { id: "admin-1", role: "WORKSHOP_ADMIN" }, "missing@example.test"))
      .rejects.toMatchObject({ statusCode: 404, code: "ACCOUNT_NOT_FOUND" });
    expect(mocks.tx.organizationMember.create).not.toHaveBeenCalled();
  });

  it("does not escalate an owner account into a mechanic", async () => {
    mocks.prisma.organizationMember.findFirst.mockResolvedValue({ id: "membership-admin" });
    mocks.prisma.user.findFirst.mockResolvedValue({ id: "owner-1", name: "Propietario", email: "owner@example.test", role: "VEHICLE_OWNER" });

    await expect(workshopService.addMember("workshop-1", { id: "admin-1", role: "WORKSHOP_ADMIN" }, "owner@example.test"))
      .rejects.toMatchObject({ statusCode: 409, code: "ACCOUNT_ROLE_CONFLICT" });
    expect(mocks.tx.organizationMember.create).not.toHaveBeenCalled();
  });
});

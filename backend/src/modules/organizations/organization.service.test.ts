import { beforeEach, describe, expect, it, vi } from "vitest";

const { transaction, createOrganization, createMembership } = vi.hoisted(() => ({
  transaction: vi.fn(),
  createOrganization: vi.fn(),
  createMembership: vi.fn()
}));
vi.mock("../../lib/prisma", () => ({ prisma: { $transaction: transaction } }));
vi.mock("../../shared/services/audit.service", () => ({ writeAudit: vi.fn() }));

import { organizationService } from "./organization.service";

describe("creación de organizaciones", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each(["VEHICLE_OWNER", "WORKSHOP_ADMIN", "MECHANIC", "DEALERSHIP_ADMIN"] as const)(
    "no permite que %s se otorgue una membresía administrativa creando una organización",
    async (role) => {
      await expect(organizationService.create({ id: "user-1", role }, { name: "Organización", type: "WORKSHOP" }))
        .rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
      expect(transaction).not.toHaveBeenCalled();
    }
  );

  it("permite que SUPER_ADMIN cree una organización y registra el rol de la membresía", async () => {
    const organization = { id: "org-1", type: "WORKSHOP" };
    createOrganization.mockResolvedValue(organization);
    createMembership.mockResolvedValue({ id: "membership-1" });
    transaction.mockImplementation(async (callback: (client: unknown) => unknown) => callback({
      organization: { create: createOrganization },
      organizationMember: { create: createMembership }
    }));

    await expect(organizationService.create({ id: "admin-1", role: "SUPER_ADMIN" }, { name: "Organización", type: "WORKSHOP" }))
      .resolves.toEqual(organization);
    expect(createMembership).toHaveBeenCalledWith({ data: { organizationId: "org-1", userId: "admin-1", role: "WORKSHOP_ADMIN" } });
  });
});

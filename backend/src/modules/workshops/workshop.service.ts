import type { UserRole } from "../../generated/prisma/client";

import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAudit } from "../../shared/services/audit.service";

type Actor = { id: string; role: UserRole };
type CreateWorkshopInput = { organizationId: string; name: string; phone?: string; address?: string };

const requireWorkshopAdmin = async (organizationId: string, actor: Actor) => {
  if (actor.role === "SUPER_ADMIN") return;
  const member = await prisma.organizationMember.findFirst({
    where: {
      organizationId,
      userId: actor.id,
      status: "ACTIVE",
      role: "WORKSHOP_ADMIN"
    },
    select: { id: true }
  });
  if (!member) {
    throw new AppError(403, "FORBIDDEN", "A workshop administrator membership is required.");
  }
};

const getWorkshop = async (workshopId: string) => {
  const workshop = await prisma.workshop.findFirst({
    where: { id: workshopId, isActive: true, organization: { is: { type: "WORKSHOP", isActive: true } } },
    include: { organization: true }
  });
  if (!workshop) throw new AppError(404, "WORKSHOP_NOT_FOUND", "The requested workshop does not exist.");
  return workshop;
};

const serializeWorkshop = (workshop: { id: string; organizationId: string; name: string; phone: string | null; address: string | null; isActive: boolean; createdAt: Date; updatedAt: Date; organization: { taxId: string | null } }) => ({
  id: workshop.id,
  organizationId: workshop.organizationId,
  name: workshop.name,
  phone: workshop.phone,
  address: workshop.address,
  isActive: workshop.isActive,
  createdAt: workshop.createdAt,
  updatedAt: workshop.updatedAt,
  taxId: workshop.organization.taxId
});

const requireWorkshopMember = async (organizationId: string, actor: Actor) => {
  if (actor.role === "SUPER_ADMIN") return;
  const member = await prisma.organizationMember.findFirst({
    where: { organizationId, userId: actor.id, status: "ACTIVE", role: { in: ["WORKSHOP_ADMIN", "MECHANIC"] } },
    select: { id: true, role: true }
  });
  if (!member) throw new AppError(404, "WORKSHOP_NOT_FOUND", "The requested workshop does not exist.");
};

const serializeMember = (member: { id: string; organizationId: string; userId: string; role: UserRole; status: string; joinedAt: Date; updatedAt: Date; user: { name: string; email: string } }, workshopId: string) => ({
  id: member.id,
  workshopId,
  userId: member.userId,
  name: member.user.name,
  email: member.user.email,
  role: member.role,
  active: member.status === "ACTIVE",
  createdAt: member.joinedAt,
  updatedAt: member.updatedAt
});

export const workshopService = {
  async listMine(actor: Actor) {
    if (actor.role === "SUPER_ADMIN") {
      const workshops = await prisma.workshop.findMany({
        where: { isActive: true, organization: { is: { type: "WORKSHOP", isActive: true } } },
        include: { organization: true }, orderBy: { createdAt: "desc" }
      });
      return workshops.map(serializeWorkshop);
    }

    const memberships = await prisma.organizationMember.findMany({
      where: {
        userId: actor.id,
        status: "ACTIVE",
        role: { in: ["WORKSHOP_ADMIN", "MECHANIC"] },
        organization: { is: { type: "WORKSHOP", isActive: true, workshop: { is: { isActive: true } } } }
      },
      include: { organization: { include: { workshop: true } } },
      orderBy: { joinedAt: "desc" }
    });
    return memberships.flatMap(({ organization }) => organization.workshop
      ? [{ ...organization.workshop, taxId: organization.taxId }]
      : []);
  },

  async getById(workshopId: string, actor: Actor) {
    const workshop = await getWorkshop(workshopId);
    await requireWorkshopMember(workshop.organizationId, actor);
    return serializeWorkshop(workshop);
  },

  async update(workshopId: string, actor: Actor, input: { name?: string; taxId?: string | null; phone?: string | null; address?: string | null }, requestId?: string) {
    const workshop = await getWorkshop(workshopId);
    await requireWorkshopAdmin(workshop.organizationId, actor);
    const organizationChanges: Record<string, unknown> = {};
    const workshopChanges: Record<string, unknown> = {};
    if (input.name !== undefined) { organizationChanges.name = input.name; workshopChanges.name = input.name; }
    if (input.taxId !== undefined) organizationChanges.taxId = input.taxId || null;
    if (input.phone !== undefined) { organizationChanges.phone = input.phone || null; workshopChanges.phone = input.phone || null; }
    if (input.address !== undefined) { organizationChanges.address = input.address || null; workshopChanges.address = input.address || null; }

    return prisma.$transaction(async (transaction) => {
      if (Object.keys(organizationChanges).length) await transaction.organization.update({ where: { id: workshop.organizationId }, data: organizationChanges });
      const updated = await transaction.workshop.update({ where: { id: workshopId }, data: workshopChanges, include: { organization: true } });
      await writeAudit({ actorUserId: actor.id, organizationId: workshop.organizationId, action: "UPDATE", entityType: "Workshop", entityId: workshopId, requestId, metadata: { changedFields: Object.keys(input).sort() } }, transaction);
      return serializeWorkshop(updated);
    });
  },

  async listMembers(workshopId: string, actor: Actor) {
    const workshop = await getWorkshop(workshopId);
    await requireWorkshopMember(workshop.organizationId, actor);
    const members = await prisma.organizationMember.findMany({
      where: { organizationId: workshop.organizationId, status: "ACTIVE", role: { in: ["WORKSHOP_ADMIN", "MECHANIC"] } },
      select: { id: true, organizationId: true, userId: true, role: true, status: true, joinedAt: true, updatedAt: true, user: { select: { name: true, email: true } } },
      orderBy: { joinedAt: "asc" }
    });
    return members.map((member) => serializeMember(member, workshopId));
  },

  async addMember(workshopId: string, actor: Actor, email: string, requestId?: string) {
    const workshop = await getWorkshop(workshopId);
    await requireWorkshopAdmin(workshop.organizationId, actor);
    const user = await prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" }, isActive: true }, select: { id: true, name: true, email: true, role: true } });
    if (!user) throw new AppError(404, "ACCOUNT_NOT_FOUND", "La persona debe tener una cuenta ENGRAIN activa antes de agregarla al taller.");
    if (user.role !== "MECHANIC") throw new AppError(409, "ACCOUNT_ROLE_CONFLICT", "Solo se pueden agregar cuentas ENGRAIN con rol de mecánico.");

    const membership = await prisma.$transaction(async (transaction) => {
      const existing = await transaction.organizationMember.findUnique({ where: { organizationId_userId: { organizationId: workshop.organizationId, userId: user.id } } });
      if (existing?.status === "ACTIVE") {
        if (existing.role !== "MECHANIC" && existing.role !== "WORKSHOP_ADMIN") throw new AppError(409, "MEMBERSHIP_ROLE_CONFLICT", "La cuenta ya pertenece a esta organización con otro rol.");
        const current = await transaction.organizationMember.findUniqueOrThrow({ where: { id: existing.id }, include: { user: { select: { name: true, email: true } } } });
        return current;
      }
      const current = existing
        ? await transaction.organizationMember.update({ where: { id: existing.id }, data: { role: "MECHANIC", status: "ACTIVE" }, include: { user: { select: { name: true, email: true } } } })
        : await transaction.organizationMember.create({ data: { organizationId: workshop.organizationId, userId: user.id, role: "MECHANIC" }, include: { user: { select: { name: true, email: true } } } });
      await writeAudit({ actorUserId: actor.id, organizationId: workshop.organizationId, action: existing ? "UPDATE" : "CREATE", entityType: "OrganizationMember", entityId: current.id, requestId, metadata: { role: "MECHANIC" } }, transaction);
      return current;
    });
    return serializeMember(membership, workshopId);
  },

  async create(actor: Actor, input: CreateWorkshopInput, requestId?: string) {
    const organization = await prisma.organization.findFirst({
      where: { id: input.organizationId, type: "WORKSHOP", isActive: true },
      select: { id: true }
    });
    if (!organization) {
      throw new AppError(404, "ORGANIZATION_NOT_FOUND", "The requested workshop organization does not exist.");
    }
    await requireWorkshopAdmin(input.organizationId, actor);

    const workshop = await prisma.workshop.create({ data: input });
    await writeAudit({
      actorUserId: actor.id,
      organizationId: input.organizationId,
      action: "CREATE",
      entityType: "Workshop",
      entityId: workshop.id,
      requestId
    });
    return workshop;
  },

  async authorizedVehicles(workshopId: string, actor: Actor) {
    const workshop = await prisma.workshop.findUnique({
      where: { id: workshopId },
      select: { id: true, organizationId: true, isActive: true }
    });
    if (!workshop || !workshop.isActive) {
      throw new AppError(404, "WORKSHOP_NOT_FOUND", "The requested workshop does not exist.");
    }

    if (actor.role !== "SUPER_ADMIN") {
      const membership = await prisma.organizationMember.findFirst({
        where: { organizationId: workshop.organizationId, userId: actor.id, status: "ACTIVE" },
        select: { id: true }
      });
      if (!membership) {
        throw new AppError(404, "WORKSHOP_NOT_FOUND", "The requested workshop does not exist.");
      }
    }

    const grants = await prisma.vehicleAccessGrant.findMany({
      where: {
        workshopId,
        status: "ACTIVE",
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }]
      },
      include: { vehicle: true },
      orderBy: { updatedAt: "desc" }
    });

    return grants.map((grant) => ({ permission: grant.permission, expiresAt: grant.expiresAt, vehicle: grant.vehicle }));
  }
};

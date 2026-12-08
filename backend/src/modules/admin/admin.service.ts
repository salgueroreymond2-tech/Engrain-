import type { Prisma, UserRole } from "../../generated/prisma/client";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { agentCatalog } from "../agents/agent.catalog";
import { plannedAgents } from "../agents/agent.roadmap";
import { workflowCatalog } from "../agents/workflow.catalog";

type Actor = { id: string; role: UserRole };
type ListInput = { page: number; limit: number; search?: string; role?: UserRole; status?: "active" | "inactive" };
type OrganizationInput = ListInput & { type?: "WORKSHOP" | "DEALERSHIP" | "PLATFORM" };
type MemberListInput = { page: number; limit: number; search?: string; role?: UserRole; status?: "ACTIVE" | "INVITED" | "SUSPENDED" };

const requirePlatformAdmin = (actor: Actor) => {
  if (actor.role !== "SUPER_ADMIN") throw new AppError(403, "FORBIDDEN", "The administrative center is restricted to SUPER_ADMIN users.");
};

export class AdminService {
  async overview(actor: Actor) {
    requirePlatformAdmin(actor);
    const [users, activeUsers, inactiveUsers, organizations, workshops, activeWorkshops, vehicles, realVehicles, simulatedVehicles, workOrders, completedWorkOrders, maintenanceRecords, aiExecutions, aiFailures, latestActivity] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.user.count({ where: { isActive: false } }),
      prisma.organization.count(),
      prisma.workshop.count(),
      prisma.workshop.count({ where: { isActive: true, organization: { isActive: true } } }),
      prisma.vehicle.count(),
      prisma.vehicle.count({ where: { isSimulated: false } }),
      prisma.vehicle.count({ where: { isSimulated: true } }),
      prisma.workOrder.count(),
      prisma.workOrder.count({ where: { status: "COMPLETED" } }),
      prisma.maintenanceRecord.count(),
      prisma.aIDecisionLog.count(),
      prisma.aIDecisionLog.count({ where: { executionStatus: "FAILED" } }),
      prisma.auditLog.findMany({
        take: 8,
        orderBy: { createdAt: "desc" },
        select: { id: true, action: true, entityType: true, createdAt: true, requestId: true, actor: { select: { name: true } } }
      })
    ]);

    return {
      generatedAt: new Date().toISOString(),
      metrics: {
        users: { total: users, active: activeUsers, inactive: inactiveUsers },
        organizations: { total: organizations, workshops: { total: workshops, active: activeWorkshops } },
        vehicles: { total: vehicles, real: realVehicles, simulated: simulatedVehicles },
        workOrders: { total: workOrders, completed: completedWorkOrders },
        maintenanceRecords,
        ai: { loggedExecutions: aiExecutions, failedExecutions: aiFailures, registeredAgents: agentCatalog.length, plannedAgents: plannedAgents.length },
        workflows: { catalogEntries: workflowCatalog.length, verifiedExecutions: 0, evidenceAvailable: false }
      },
      latestActivity: latestActivity.map((event) => ({
        id: event.id,
        action: event.action,
        resourceType: event.entityType,
        occurredAt: event.createdAt,
        requestId: event.requestId,
        actorName: event.actor?.name ?? "Cuenta eliminada"
      }))
    };
  }

  async users(actor: Actor, input: ListInput) {
    requirePlatformAdmin(actor);
    const where: Prisma.UserWhereInput = {
      ...(input.search ? { OR: [{ name: { contains: input.search, mode: "insensitive" } }, { email: { contains: input.search, mode: "insensitive" } }] } : {}),
      ...(input.role ? { role: input.role } : {}),
      ...(input.status ? { isActive: input.status === "active" } : {})
    };
    const [total, records] = await prisma.$transaction([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        skip: (input.page - 1) * input.limit,
        take: input.limit,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        select: {
          id: true, name: true, email: true, role: true, isActive: true, createdAt: true, updatedAt: true,
          organizationMemberships: { select: { role: true, status: true, organization: { select: { id: true, name: true, type: true } } } }
        }
      })
    ]);
    return { items: records, pagination: { page: input.page, limit: input.limit, total, pages: Math.ceil(total / input.limit) } };
  }

  async organizations(actor: Actor, input: OrganizationInput) {
    requirePlatformAdmin(actor);
    const where: Prisma.OrganizationWhereInput = {
      ...(input.type ? { type: input.type } : {}),
      ...(input.status ? { isActive: input.status === "active" } : {}),
      ...(input.search ? { OR: [{ name: { contains: input.search, mode: "insensitive" } }, { email: { contains: input.search, mode: "insensitive" } }] } : {})
    };
    const [total, records] = await prisma.$transaction([
      prisma.organization.count({ where }),
      prisma.organization.findMany({
        where,
        skip: (input.page - 1) * input.limit,
        take: input.limit,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        select: {
          id: true, name: true, type: true, isActive: true, createdAt: true,
          workshop: { select: { id: true, name: true, isActive: true } },
          _count: { select: { members: true, workOrders: true, maintenanceRecords: true } }
        }
      })
    ]);
    return { items: records, pagination: { page: input.page, limit: input.limit, total, pages: Math.ceil(total / input.limit) } };
  }

  async updateUser(actor: Actor, id: string, input: { role?: UserRole; isActive?: boolean }) {
    requirePlatformAdmin(actor);
    if (id === actor.id) throw new AppError(409, "SELF_ADMIN_CHANGE_BLOCKED", "Use another platform administrator to change your own role or account status.");
    return prisma.$transaction(async (tx) => {
      const current = await tx.user.findUnique({ where: { id }, select: { id: true, name: true, email: true, role: true, isActive: true, organizationMemberships: { where: { status: "ACTIVE" }, select: { id: true, organizationId: true, role: true, organization: { select: { type: true } } } } } });
      if (!current) throw new AppError(404, "USER_NOT_FOUND", "The user was not found.");

      const nextRole = input.role ?? current.role;
      const nextActive = input.isActive ?? current.isActive;
      if (nextRole === current.role && nextActive === current.isActive) throw new AppError(409, "NO_ADMIN_CHANGE", "The requested user values are already set.");

      const removesActiveAdmin = current.role === "SUPER_ADMIN" && current.isActive && (nextRole !== "SUPER_ADMIN" || !nextActive);
      if (removesActiveAdmin) {
        const otherActiveAdmins = await tx.user.count({ where: { id: { not: current.id }, role: "SUPER_ADMIN", isActive: true } });
        if (otherActiveAdmins < 1) throw new AppError(409, "LAST_SUPER_ADMIN", "At least one active platform administrator must remain.");
      }
      if (nextRole !== current.role) {
        for (const membership of current.organizationMemberships) {
          const compatibleRoles: UserRole[] = membership.organization.type === "WORKSHOP"
            ? ["WORKSHOP_ADMIN", "MECHANIC"]
            : membership.organization.type === "DEALERSHIP"
              ? ["DEALERSHIP_ADMIN", "SALES_AGENT"]
              : [];
          if (nextRole !== "SUPER_ADMIN" && !compatibleRoles.includes(nextRole)) {
            throw new AppError(409, "ACTIVE_MEMBERSHIP_CONFLICT", "Suspend incompatible organization memberships before changing this user's global role.");
          }
        }
      }
      if (nextRole !== current.role || !nextActive) {
        for (const membership of current.organizationMemberships) {
          const adminRole: UserRole | null = membership.organization.type === "WORKSHOP" ? "WORKSHOP_ADMIN" : membership.organization.type === "DEALERSHIP" ? "DEALERSHIP_ADMIN" : null;
          if (adminRole && membership.role === adminRole && ((nextRole !== adminRole && nextRole !== "SUPER_ADMIN") || !nextActive)) {
            const otherActiveAdmins = await tx.organizationMember.count({ where: { organizationId: membership.organizationId, userId: { not: id }, role: adminRole, status: "ACTIVE", user: { isActive: true, role: adminRole } } });
            if (otherActiveAdmins < 1) throw new AppError(409, "LAST_ORGANIZATION_ADMIN", "Assign another active organization administrator before changing this account's global role.");
          }
        }
      }

      const updated = await tx.user.update({ where: { id }, data: { role: nextRole, isActive: nextActive }, select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true, updatedAt: true } });
      if (nextRole !== current.role && nextRole !== "SUPER_ADMIN") {
        for (const membership of current.organizationMemberships) {
          if (membership.role !== nextRole) {
            await tx.organizationMember.update({ where: { organizationId_userId: { organizationId: membership.organizationId, userId: id } }, data: { role: nextRole } });
            await tx.auditLog.create({ data: {
              actorUserId: actor.id,
              organizationId: membership.organizationId,
              action: "UPDATE",
              entityType: "OrganizationMember",
              entityId: membership.id,
              metadata: { userId: id, previousRole: membership.role, newRole: nextRole, source: "GLOBAL_ROLE_CHANGE" }
            } });
          }
        }
      }
      const sessionsRevoked = nextRole !== current.role || !nextActive
        ? (await tx.authSession.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } })).count
        : 0;
      await tx.auditLog.create({ data: {
        actorUserId: actor.id,
        action: "UPDATE",
        entityType: "User",
        entityId: id,
        metadata: { previousRole: current.role, newRole: updated.role, previousActive: current.isActive, newActive: updated.isActive, sessionsRevoked }
      } });
      return { ...updated, sessionsRevoked };
    }, { isolationLevel: "Serializable" });
  }

  async updateOrganization(actor: Actor, id: string, input: { isActive?: boolean; workshopIsActive?: boolean }) {
    requirePlatformAdmin(actor);
    return prisma.$transaction(async (tx) => {
      const current = await tx.organization.findUnique({ where: { id }, select: { id: true, name: true, type: true, isActive: true, workshop: { select: { id: true, isActive: true } } } });
      if (!current) throw new AppError(404, "ORGANIZATION_NOT_FOUND", "The organization was not found.");
      if (input.workshopIsActive !== undefined && !current.workshop) throw new AppError(422, "WORKSHOP_STATUS_NOT_APPLICABLE", "This organization has no workshop profile.");
      const nextOrganizationActive = input.isActive ?? current.isActive;
      const nextWorkshopActive = input.workshopIsActive ?? current.workshop?.isActive;
      if (nextOrganizationActive === current.isActive && nextWorkshopActive === current.workshop?.isActive) throw new AppError(409, "NO_ADMIN_CHANGE", "The requested organization values are already set.");

      const updated = await tx.organization.update({ where: { id }, data: { isActive: nextOrganizationActive }, select: { id: true, name: true, type: true, isActive: true, createdAt: true } });
      if (current.workshop && input.workshopIsActive !== undefined && input.workshopIsActive !== current.workshop.isActive) {
        await tx.workshop.update({ where: { id: current.workshop.id }, data: { isActive: input.workshopIsActive } });
      }
      await tx.auditLog.create({ data: {
        actorUserId: actor.id,
        organizationId: id,
        action: "UPDATE",
        entityType: "Organization",
        entityId: id,
        metadata: {
          previousActive: current.isActive,
          newActive: updated.isActive,
          previousWorkshopActive: current.workshop?.isActive ?? null,
          newWorkshopActive: nextWorkshopActive ?? null
        }
      } });
      return { ...updated, workshop: current.workshop ? { id: current.workshop.id, isActive: nextWorkshopActive! } : null };
    }, { isolationLevel: "Serializable" });
  }

  async organizationMembers(actor: Actor, organizationId: string, input: MemberListInput) {
    requirePlatformAdmin(actor);
    const organization = await prisma.organization.findUnique({ where: { id: organizationId }, select: { id: true, type: true } });
    if (!organization) throw new AppError(404, "ORGANIZATION_NOT_FOUND", "The organization was not found.");
    const where: Prisma.OrganizationMemberWhereInput = {
      organizationId,
      ...(input.role ? { role: input.role } : {}),
      ...(input.status ? { status: input.status } : {}),
      ...(input.search ? { user: { OR: [{ name: { contains: input.search, mode: "insensitive" } }, { email: { contains: input.search, mode: "insensitive" } }] } } : {})
    };
    const [total, records] = await prisma.$transaction([
      prisma.organizationMember.count({ where }),
      prisma.organizationMember.findMany({
        where,
        skip: (input.page - 1) * input.limit,
        take: input.limit,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        select: { id: true, role: true, status: true, joinedAt: true, createdAt: true, user: { select: { id: true, name: true, email: true, role: true, isActive: true } } }
      })
    ]);
    return { organizationType: organization.type, items: records, pagination: { page: input.page, limit: input.limit, total, pages: Math.ceil(total / input.limit) } };
  }

  async updateOrganizationMember(actor: Actor, organizationId: string, memberId: string, input: { role?: UserRole; status?: "ACTIVE" | "INVITED" | "SUSPENDED" }) {
    requirePlatformAdmin(actor);
    return prisma.$transaction(async (tx) => {
      const current = await tx.organizationMember.findFirst({
        where: { id: memberId, organizationId },
        select: { id: true, userId: true, role: true, status: true, organization: { select: { type: true } }, user: { select: { role: true } } }
      });
      if (!current) throw new AppError(404, "ORGANIZATION_MEMBER_NOT_FOUND", "The organization member was not found.");
      const allowedRoles: UserRole[] = current.organization.type === "WORKSHOP"
        ? ["WORKSHOP_ADMIN", "MECHANIC"]
        : current.organization.type === "DEALERSHIP"
          ? ["DEALERSHIP_ADMIN", "SALES_AGENT"]
          : [];
      if (!allowedRoles.length) throw new AppError(422, "MEMBERSHIP_ROLE_NOT_APPLICABLE", "Platform organizations do not support administrative memberships.");
      const nextRole = input.role ?? current.role;
      const nextStatus = input.status ?? current.status;
      if (!allowedRoles.includes(nextRole)) throw new AppError(422, "INVALID_ORGANIZATION_MEMBER_ROLE", "The role is not valid for this organization type.");
      if (input.role !== undefined && current.user.role !== "SUPER_ADMIN" && nextRole !== current.user.role) throw new AppError(409, "GLOBAL_ROLE_MISMATCH", "Change the user's global role first, then assign the matching organization membership role.");
      if (nextRole === current.role && nextStatus === current.status) throw new AppError(409, "NO_ADMIN_CHANGE", "The requested membership values are already set.");

      const adminRole: UserRole = current.organization.type === "WORKSHOP" ? "WORKSHOP_ADMIN" : "DEALERSHIP_ADMIN";
      const removesLastAdmin = current.role === adminRole && current.status === "ACTIVE" && (nextRole !== adminRole || nextStatus !== "ACTIVE");
      if (removesLastAdmin) {
        const otherActiveAdmins = await tx.organizationMember.count({ where: { organizationId, id: { not: current.id }, role: adminRole, status: "ACTIVE", user: { isActive: true, role: adminRole } } });
        if (otherActiveAdmins < 1) throw new AppError(409, "LAST_ORGANIZATION_ADMIN", "At least one active organization administrator must remain.");
      }

      const updated = await tx.organizationMember.update({
        where: { id: memberId },
        data: { role: nextRole, status: nextStatus },
        select: { id: true, role: true, status: true, joinedAt: true, createdAt: true, user: { select: { id: true, name: true, email: true, isActive: true } } }
      });
      await tx.auditLog.create({ data: {
        actorUserId: actor.id,
        organizationId,
        action: "UPDATE",
        entityType: "OrganizationMember",
        entityId: memberId,
        metadata: { previousRole: current.role, newRole: updated.role, previousStatus: current.status, newStatus: updated.status }
      } });
      return updated;
    }, { isolationLevel: "Serializable" });
  }
}

export const adminService = new AdminService();

import type { Prisma, UserRole } from "../../generated/prisma/client";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { agentCatalog } from "../agents/agent.catalog";
import { plannedAgents } from "../agents/agent.roadmap";
import { workflowCatalog } from "../agents/workflow.catalog";

type Actor = { id: string; role: UserRole };
type ListInput = { page: number; limit: number; search?: string; role?: UserRole; status?: "active" | "inactive" };
type OrganizationInput = ListInput & { type?: "WORKSHOP" | "DEALERSHIP" | "PLATFORM" };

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
}

export const adminService = new AdminService();

import { z } from "zod";

export const adminListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(120).optional(),
  role: z.enum(["SUPER_ADMIN", "WORKSHOP_ADMIN", "MECHANIC", "VEHICLE_OWNER", "DEALERSHIP_ADMIN", "SALES_AGENT"]).optional(),
  status: z.enum(["active", "inactive"]).optional()
});

export const adminOrganizationQuerySchema = adminListQuerySchema.extend({
  type: z.enum(["WORKSHOP", "DEALERSHIP", "PLATFORM"]).optional()
});

const adminRoleSchema = z.enum(["SUPER_ADMIN", "WORKSHOP_ADMIN", "MECHANIC", "VEHICLE_OWNER", "DEALERSHIP_ADMIN", "SALES_AGENT"]);

export const adminIdParamsSchema = z.object({ id: z.string().cuid() });
export const adminMemberParamsSchema = z.object({ id: z.string().cuid(), memberId: z.string().cuid() });

export const adminUserUpdateSchema = z.object({
  role: adminRoleSchema.optional(),
  isActive: z.boolean().optional()
}).refine((value) => value.role !== undefined || value.isActive !== undefined, { message: "Provide a role or active status to update." });

export const adminOrganizationUpdateSchema = z.object({
  isActive: z.boolean().optional(),
  workshopIsActive: z.boolean().optional()
}).refine((value) => value.isActive !== undefined || value.workshopIsActive !== undefined, { message: "Provide an organization or workshop status to update." });

export const adminOrganizationMembersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(120).optional(),
  role: z.enum(["WORKSHOP_ADMIN", "MECHANIC", "DEALERSHIP_ADMIN", "SALES_AGENT"]).optional(),
  status: z.enum(["ACTIVE", "INVITED", "SUSPENDED"]).optional()
});

export const adminOrganizationMemberUpdateSchema = z.object({
  role: z.enum(["WORKSHOP_ADMIN", "MECHANIC", "DEALERSHIP_ADMIN", "SALES_AGENT"]).optional(),
  status: z.enum(["ACTIVE", "INVITED", "SUSPENDED"]).optional()
}).refine((value) => value.role !== undefined || value.status !== undefined, { message: "Provide a role or membership status to update." });

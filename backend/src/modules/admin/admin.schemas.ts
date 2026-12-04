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

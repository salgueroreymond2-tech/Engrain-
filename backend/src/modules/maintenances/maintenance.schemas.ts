import { z } from "zod";

const maintenanceStatus = z.enum(["SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]);

export const maintenanceIdSchema = z.object({ id: z.string().cuid() });

export const listMaintenancesQuerySchema = z.object({
  vehicleId: z.string().cuid().optional(),
  status: maintenanceStatus.optional()
}).strict();

export const createMaintenanceSchema = z.object({
  vehicleId: z.string().cuid(),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(10_000).optional(),
  dueDate: z.string().datetime().optional(),
  completedAt: z.string().datetime().optional(),
  mileageKm: z.number().int().min(0).max(5_000_000).optional(),
  intervalKm: z.number().int().min(100).max(500_000).optional(),
  intervalDays: z.number().int().min(1).max(3_650).optional(),
  reminderEnabled: z.boolean().optional(),
  sourceName: z.string().trim().min(2).max(160).optional(),
  sourceReference: z.string().trim().url().max(500).optional(),
  status: maintenanceStatus.optional(),
  workshopId: z.string().cuid().optional(),
  workOrderId: z.string().cuid().optional()
}).strict();

export const updateMaintenanceSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(10_000).optional(),
  dueDate: z.string().datetime().optional(),
  mileageKm: z.number().int().min(0).max(5_000_000).optional(),
  intervalKm: z.number().int().min(100).max(500_000).nullable().optional(),
  intervalDays: z.number().int().min(1).max(3_650).nullable().optional(),
  reminderEnabled: z.boolean().optional(),
  sourceName: z.string().trim().min(2).max(160).optional(),
  sourceReference: z.string().trim().url().max(500).nullable().optional(),
  postponedUntil: z.string().datetime().nullable().optional(),
  status: maintenanceStatus.optional()
}).strict().refine((input) => Object.keys(input).length > 0, {
  message: "At least one schedule field is required."
});

import { z } from "zod";

export const workOrderIdSchema = z.object({
  id: z.string().cuid(),
});

export const createWorkOrderSchema = z.object({
  vehicleId: z.string().cuid(),
  workshopId: z.string().cuid().optional(),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(10_000).optional(),
  status: z.enum(["DRAFT", "SCHEDULED", "IN_PROGRESS"]).optional(),
  idempotencyKey: z.string().uuid().optional(),
}).strict();

export const receptionPreviewSchema = z.object({
  vehicleId: z.string().cuid(),
  workshopId: z.string().cuid().optional(),
  reason: z.string().trim().min(5).max(2000),
  symptoms: z.string().trim().max(3000).optional(),
  requestedService: z.string().trim().max(160).optional(),
  observations: z.string().trim().max(3000).optional()
}).strict();

export const updateWorkOrderSchema = z.object({
  status: z.enum(["DRAFT", "SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional(),
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(10_000).optional(),
  closedAt: z.string().datetime().optional(),
}).strict().refine((input) => input.status !== undefined || input.title !== undefined || input.description !== undefined, {
  message: "At least one editable work order field is required."
});

export const listWorkOrdersQuerySchema = z.object({
  vehicleId: z.string().cuid().optional(),
  workshopId: z.string().cuid().optional(),
  status: z.enum(["DRAFT", "SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional(),
}).strict();

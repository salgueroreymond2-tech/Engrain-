import { z } from "zod";

export const workOrderIdSchema = z.object({
  id: z.string().cuid(),
});

const workOrderItemSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  type: z.enum(["PROCEDURE", "DIAGNOSTIC", "PART", "SUPPLY"]),
  description: z.string().trim().min(2).max(240),
  quantity: z.number().int().min(1).max(10_000),
  unitPrice: z.number().min(0).max(1_000_000).optional(),
  unitPriceCents: z.number().int().min(0).max(100_000_000).optional(),
  partNumber: z.string().trim().max(120).optional(),
  completed: z.boolean().optional(),
  status: z.enum(["PENDING", "COMPLETED", "CANCELLED", "REQUESTED", "RESERVED", "USED", "RETURNED"]).optional()
}).strict().superRefine((item, context) => {
  const status = item.status ?? (item.completed ? item.type === "PART" || item.type === "SUPPLY" ? "USED" : "COMPLETED" : item.type === "PART" || item.type === "SUPPLY" ? "REQUESTED" : "PENDING");
  if ((item.type === "PART" || item.type === "SUPPLY") && !["REQUESTED", "RESERVED", "USED", "RETURNED"].includes(status)) {
    context.addIssue({ code: "custom", path: ["status"], message: "Parts must use requested, reserved, used or returned state." });
  }
  if ((item.type === "PROCEDURE" || item.type === "DIAGNOSTIC") && !["PENDING", "COMPLETED", "CANCELLED"].includes(status)) {
    context.addIssue({ code: "custom", path: ["status"], message: "Work activities must use pending, completed or cancelled state." });
  }
});

export const workOrderEvidenceHeadersSchema = z.object({
  fileName: z.string().trim().min(1).max(180).regex(/^[^/\\\u0000-\u001f]+$/),
  mimeType: z.enum(["application/pdf", "image/jpeg", "image/png", "image/webp"]),
  category: z.enum(["BEFORE", "DURING", "AFTER", "COMPONENT", "PART", "FINDING", "OTHER"]),
  workOrderItemId: z.string().cuid().optional(),
  description: z.string().trim().max(1000).optional()
}).strict();

export const createWorkOrderSchema = z.object({
  vehicleId: z.string().cuid(),
  workshopId: z.string().cuid().optional(),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(10_000).optional(),
  receptionMileageKm: z.number().int().min(0).max(5_000_000).optional(),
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
  receptionMileageKm: z.number().int().min(0).max(5_000_000).optional(),
  completionMileageKm: z.number().int().min(0).max(5_000_000).nullable().optional(),
  items: z.array(workOrderItemSchema).max(100).optional(),
}).strict().refine((input) => input.status !== undefined || input.title !== undefined || input.description !== undefined || input.receptionMileageKm !== undefined || input.completionMileageKm !== undefined || input.items !== undefined, {
  message: "At least one editable work order field is required."
});

export const listWorkOrdersQuerySchema = z.object({
  vehicleId: z.string().cuid().optional(),
  workshopId: z.string().cuid().optional(),
  status: z.enum(["DRAFT", "SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional(),
}).strict();

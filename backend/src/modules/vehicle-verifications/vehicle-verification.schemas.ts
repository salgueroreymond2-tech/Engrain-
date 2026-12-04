import { z } from "zod";

const id = z.string().trim().min(1).max(64);
const checklistItem = z.object({
  key: z.string().trim().min(2).max(80),
  label: z.string().trim().min(2).max(160),
  status: z.enum(["REVIEWED", "WORKSHOP_RECORDED", "OWNER_DECLARED", "INSUFFICIENT_EVIDENCE", "NOT_REVIEWED", "INCONSISTENT"]),
  method: z.enum(["DOCUMENT", "VISUAL", "SYSTEM_RECORD", "OBD2_READ", "OWNER_DECLARATION", "NOT_APPLICABLE"]).default("NOT_APPLICABLE"),
  note: z.string().trim().max(1_000).optional(),
  evidenceIds: z.array(id).max(20).default([])
}).strict().superRefine((item, context) => {
  if (new Set(item.evidenceIds).size !== item.evidenceIds.length) context.addIssue({ code: "custom", path: ["evidenceIds"], message: "Evidence IDs must be unique." });
  if (["REVIEWED", "WORKSHOP_RECORDED"].includes(item.status) && !item.note?.trim() && item.evidenceIds.length === 0) context.addIssue({ code: "custom", path: ["note"], message: "A review result needs an observation or an evidence reference." });
});

export const vehicleVerificationParamsSchema = z.object({ vehicleId: id }).strict();
export const verificationIdParamsSchema = z.object({ id }).strict();
export const publicVerificationParamsSchema = z.object({ publicToken: z.string().regex(/^[A-Za-z0-9_-]{40,64}$/) }).strict();
export const createVehicleVerificationSchema = z.object({
  workOrderId: id.optional(),
  inspectedAt: z.coerce.date().optional(),
  findings: z.string().trim().max(5_000).optional(),
  limitations: z.string().trim().max(5_000).optional(),
  checklist: z.array(checklistItem).min(1).max(30)
}).strict();
export const updateVehicleVerificationSchema = createVehicleVerificationSchema.omit({ workOrderId: true }).partial().strict();
export const revokeVehicleVerificationSchema = z.object({ reason: z.string().trim().min(8).max(500) }).strict();

export type VehicleVerificationInput = z.infer<typeof createVehicleVerificationSchema>;

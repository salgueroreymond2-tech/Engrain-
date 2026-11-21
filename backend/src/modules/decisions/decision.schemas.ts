import { z } from "zod";

const cuid = z.string().cuid();

export const vehicleDecisionParamsSchema = z.object({ id: cuid });
export const decisionParamsSchema = z.object({ id: cuid });

export const createDecisionSchema = z.object({
  subjectType: z.enum(["VEHICLE_INCIDENT", "DOCUMENT", "HISTORY"]).default("VEHICLE_INCIDENT"),
  subjectId: z.string().trim().min(1).max(64).optional(),
  description: z.string().trim().min(3).max(4_000),
  documentText: z.string().trim().min(3).max(6_000).optional()
}).superRefine((input, context) => {
  if (input.subjectType === "DOCUMENT" && !input.documentText && !input.subjectId) {
    context.addIssue({ code: "custom", path: ["documentText"], message: "A document subject requires documentText or subjectId." });
  }
});

export const reviewDecisionSchema = z.object({
  status: z.enum(["ACCEPTED", "REJECTED"]),
  reviewNote: z.string().trim().min(3).max(2_000)
});

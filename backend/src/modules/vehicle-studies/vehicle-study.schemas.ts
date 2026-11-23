import { z } from "zod";

const cuid = z.string().cuid();
const platePart = z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9 -]+$/);

export const studyPlateSchema = z.object({
  category: platePart.max(24).optional(),
  code: platePart.max(24).optional(),
  number: platePart
});

export const createStudySchema = z.object({
  plate: studyPlateSchema,
  mode: z.enum(["MANUAL", "SIMULATED"]).default("MANUAL")
});

export const studyIdSchema = z.object({ id: cuid });

export const studySectionParamsSchema = z.object({
  id: cuid,
  sectionKey: z.enum(["IDENTIFICATION", "REGISTRY", "TAX", "MARCHAMO", "INFRACTIONS", "INSPECTION", "MAINTENANCE", "REPAIRS", "DIAGNOSTICS", "MILEAGE", "INCONSISTENCIES", "ALERTS"])
});

export const createStudyShareSchema = z.object({
  sectionKeys: z.array(z.enum(["IDENTIFICATION", "REGISTRY", "TAX", "MARCHAMO", "INFRACTIONS", "INSPECTION", "MAINTENANCE", "REPAIRS", "DIAGNOSTICS", "MILEAGE", "INCONSISTENCIES", "ALERTS"])).min(1).max(12),
  expiresAt: z.coerce.date().optional()
}).superRefine((input, context) => {
  if (new Set(input.sectionKeys).size !== input.sectionKeys.length) {
    context.addIssue({ code: "custom", path: ["sectionKeys"], message: "Section keys must not contain duplicates." });
  }
  if (input.expiresAt && input.expiresAt <= new Date()) {
    context.addIssue({ code: "custom", path: ["expiresAt"], message: "expiresAt must be in the future." });
  }
});

export const studyShareParamsSchema = z.object({ id: cuid, shareId: cuid });
export const publicStudyParamsSchema = z.object({ publicToken: z.string().regex(/^[A-Za-z0-9_-]{32,64}$/) });
export const studyQuestionSchema = z.object({ question: z.string().trim().min(3).max(2_000), conversationId: cuid.optional() });

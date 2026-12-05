import { z } from "zod";

const cuid = z.string().cuid();

export const privacyDocumentIdSchema = z.object({ id: cuid });
export const privacyRequestIdSchema = z.object({ id: cuid });
export const acknowledgePrivacyExportSchema = z.object({ downloaded: z.literal(true) }).strict();
export const privacyRequestListSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  status: z.enum(["RECEIVED", "IDENTITY_PENDING", "UNDER_REVIEW", "APPROVED", "PROCESSING", "COMPLETED", "REJECTED", "FAILED", "CANCELLED"]).optional(),
  type: z.enum(["ACCESS", "RECTIFICATION", "DELETION"]).optional()
});

export const createPrivacyRequestSchema = z.object({
  type: z.enum(["ACCESS", "RECTIFICATION", "DELETION"]),
  scope: z.enum(["PROFILE", "VEHICLES", "MAINTENANCE", "WORK_ORDERS", "DOCUMENTS", "CONSENTS", "ACCOUNT", "OTHER"]),
  description: z.string().trim().min(8).max(2_000),
  requestedCorrection: z.string().trim().min(3).max(2_000).optional(),
  password: z.string().min(1).max(128),
  confirmation: z.string().optional()
}).superRefine((input, context) => {
  if (input.type === "RECTIFICATION" && !input.requestedCorrection) {
    context.addIssue({ code: "custom", path: ["requestedCorrection"], message: "Describe the correction requested." });
  }
  if (input.type === "DELETION" && input.confirmation !== "SOLICITAR ELIMINACIÓN") {
    context.addIssue({ code: "custom", path: ["confirmation"], message: "Type the confirmation phrase to request account deletion." });
  }
});

export const createPrivacyConsentSchema = z.object({
  purpose: z.enum(["MARKETING_EMAILS", "PRODUCT_ANALYTICS"]),
  documentId: cuid,
  granted: z.boolean()
}).strict();

export const createPrivacyDocumentSchema = z.object({
  type: z.enum(["PRIVACY_POLICY", "TERMS", "NOTICE"]),
  version: z.string().trim().min(1).max(80),
  title: z.string().trim().min(3).max(180),
  content: z.string().trim().min(100).max(100_000),
  effectiveAt: z.coerce.date()
}).strict();

export const publishPrivacyDocumentSchema = z.object({
  legalReviewConfirmed: z.literal(true),
  rationale: z.string().trim().min(10).max(2_000)
}).strict();

export const reviewPrivacyRequestSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  rationale: z.string().trim().min(10).max(2_000)
}).strict();

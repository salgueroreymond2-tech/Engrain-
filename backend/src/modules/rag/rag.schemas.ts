import { z } from "zod";

const cuid = z.string().cuid();
const sourceType = z.enum(["AUTOMOTIVE_MANUAL", "PDF", "DTC_CATALOG", "MAINTENANCE_RECORD", "WORK_ORDER", "DIAGNOSTIC_SCAN", "INVOICE", "EVIDENCE", "TEXTUAL_EVIDENCE", "DEMO"]);

export const documentIdSchema = z.object({ id: cuid });
export const conversationIdSchema = z.object({ id: cuid });
export const vehicleIdSchema = z.object({ id: cuid });

export const ingestDocumentSchema = z.object({
  scope: z.enum(["PLATFORM", "ORGANIZATION", "VEHICLE"]),
  sourceType,
  title: z.string().trim().min(3).max(255),
  originalFileName: z.string().trim().min(1).max(255).optional(),
  mimeType: z.enum(["text/plain", "text/markdown", "text/html", "application/pdf"]),
  text: z.string().min(20).max(300_000),
  organizationId: cuid.optional(),
  vehicleId: cuid.optional(),
  sourceEntityType: z.string().trim().min(1).max(80).optional(),
  sourceEntityId: z.string().trim().min(1).max(64).optional(),
  rightsConfirmed: z.literal(true),
  metadata: z.record(z.string(), z.unknown()).optional()
});

const question = z.string().trim().min(3).max(2_000);
export const ragQuestionSchema = z.object({ question, organizationId: cuid.optional(), conversationId: cuid.optional() });
export const vehicleRagQuestionSchema = z.object({ question, conversationId: cuid.optional() });

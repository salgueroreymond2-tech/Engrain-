import { z } from "zod";

const cuid = z.string().cuid();

export const governanceDecisionLogIdSchema = z.object({ id: cuid });
export const governanceListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  vehicleId: cuid.optional(),
  organizationId: cuid.optional(),
  type: z.enum(["VEHICLE_DECISION", "RAG_RESPONSE", "DIAGNOSTIC_ANALYSIS", "DOCUMENT_CLASSIFICATION"]).optional(),
  executionStatus: z.enum(["COMPLETED", "FAILED", "BLOCKED"]).optional()
});

export const governanceSimpleListQuerySchema = z.object({ limit: z.coerce.number().int().min(1).max(100).default(50) });

export const humanReviewSchema = z.object({
  outcome: z.enum(["ACCEPTED", "REJECTED", "ESCALATED"]),
  rationale: z.string().trim().min(3).max(2_000)
});

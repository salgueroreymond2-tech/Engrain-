import { z } from "zod";

export const historyCoverageVehicleIdSchema = z.object({ id: z.string().cuid() }).strict();

export const historyCoverageExpectationIdSchema = z.object({
  id: z.string().cuid(),
  expectationId: z.string().cuid()
}).strict();

export const createMaintenanceExpectationSchema = z.object({
  serviceKey: z.string().trim().min(2).max(80).regex(/^[\p{L}\p{N} _-]+$/u),
  name: z.string().trim().min(2).max(160),
  matchTerms: z.array(z.string().trim().min(2).max(80)).max(12).default([]),
  intervalKm: z.number().int().min(100).max(500_000).optional(),
  intervalDays: z.number().int().min(1).max(3_650).optional()
}).strict().refine((value) => value.intervalKm !== undefined || value.intervalDays !== undefined, {
  message: "At least one explicit interval (kilometers or days) is required."
});

export type CreateMaintenanceExpectationInput = z.infer<typeof createMaintenanceExpectationSchema>;

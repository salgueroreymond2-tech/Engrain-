import { z } from "zod";

const cuid = z.string().cuid();

export const triageReportSchema = z.object({
  vehicleId: cuid.optional(),
  workOrderId: cuid.optional(),
  descripcionProblema: z.string().trim().min(3).max(4_000),
  kilometrajeActual: z.number().int().min(0).max(10_000_000).optional(),
  tipoVehiculo: z.string().trim().min(2).max(80),
  codigosOBD: z.array(z.string().trim().regex(/^[PBCU][0-9A-F]{4}$/i)).max(40).default([]),
  sintomas: z.array(z.string().trim().min(2).max(240)).max(20).default([]),
  observacionesMecanico: z.string().trim().max(4_000).optional(),
  origenReporte: z.enum(["PROPIETARIO", "TALLER", "OBD2", "SIMULADOR"])
});

export const triageIdParamsSchema = z.object({ id: cuid });

export const triageReviewSchema = z.object({
  outcome: z.enum(["CONFIRMED", "CORRECTED", "ESCALATED"]),
  confirmedMaintenanceType: z.enum(["PREVENTIVE", "CORRECTIVE_MINOR", "CORRECTIVE_CRITICAL", "WARRANTY_INSPECTION", "INSUFFICIENT_INFORMATION"]).optional(),
  rationale: z.string().trim().min(5).max(2_000)
}).superRefine((input, context) => {
  if (input.outcome === "CORRECTED" && !input.confirmedMaintenanceType) {
    context.addIssue({ code: "custom", path: ["confirmedMaintenanceType"], message: "A corrected review must provide confirmedMaintenanceType." });
  }
});

export type TriageReportInput = z.infer<typeof triageReportSchema>;
export type TriageReviewInput = z.infer<typeof triageReviewSchema>;

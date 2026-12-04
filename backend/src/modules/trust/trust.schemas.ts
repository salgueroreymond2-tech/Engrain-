import { z } from "zod";

const source = z.enum(["OBD2_DEVICE", "WORKSHOP_RECORDED", "EVIDENCE_BACKED", "OWNER_DECLARED", "SIMULATED"]);

export const vehicleIdSchema = z.object({ id: z.string().cuid() });
export const recordIdSchema = z.object({ id: z.string().cuid() });

export const createMileageLogSchema = z.object({
  mileageKm: z.coerce.number().int().min(0).max(5_000_000),
  recordedAt: z.coerce.date().optional(),
  recordSource: source.default("OWNER_DECLARED"),
  organizationId: z.string().cuid().optional()
});

const maintenanceFields = {
  title: z.string().trim().min(3).max(160),
  category: z.enum(["OIL_CHANGE", "FILTER_CHANGE", "BRAKES", "BATTERY", "TIRES", "TRANSMISSION", "SUSPENSION", "COOLING", "GENERAL_INSPECTION", "MECHANICAL_REPAIR", "ELECTRICAL_REPAIR", "OTHER"]).optional(),
  description: z.string().trim().min(3).max(10_000).optional(),
  performedAt: z.coerce.date().optional(),
  mileageKm: z.coerce.number().int().min(0).max(5_000_000).optional(),
  responsibleType: z.enum(["OWNER", "WORKSHOP_DECLARED", "MECHANIC_DECLARED", "UNSPECIFIED"]).optional(),
  responsibleLabel: z.string().trim().max(160).optional(),
  laborCostCents: z.number().int().min(0).max(100_000_000).optional(),
  currency: z.enum(["CRC", "USD"]).optional(),
  workOrderId: z.string().cuid().optional(),
  workshopId: z.string().cuid().optional(),
  organizationId: z.string().cuid().optional(),
  recordSource: source.default("OWNER_DECLARED"),
  evidenceIds: z.array(z.string().cuid()).max(12).default([]),
  parts: z.array(z.object({
    partNumber: z.string().trim().max(120).optional(),
    name: z.string().trim().min(2).max(160),
    quantity: z.number().int().min(1).max(10_000).default(1),
    unitCostCents: z.number().int().min(0).max(100_000_000).optional()
  })).max(50).default([])
};

export const createMaintenanceSchema = z.object(maintenanceFields).superRefine((value, context) => {
  if (value.recordSource === "EVIDENCE_BACKED" && value.evidenceIds.length === 0) {
    context.addIssue({ code: "custom", path: ["evidenceIds"], message: "EVIDENCE_BACKED records require at least one server-uploaded evidence ID." });
  }
  if (value.recordSource === "WORKSHOP_RECORDED" && (!value.workshopId || !value.organizationId)) {
    context.addIssue({ code: "custom", message: "WORKSHOP_RECORDED records require workshopId and organizationId." });
  }
});

export const correctionSchema = z.object({
  correctionReason: z.string().trim().min(10).max(2_000),
  title: maintenanceFields.title.optional(),
  category: maintenanceFields.category,
  description: z.string().trim().max(10_000).optional(),
  performedAt: maintenanceFields.performedAt,
  mileageKm: maintenanceFields.mileageKm,
  responsibleType: maintenanceFields.responsibleType,
  responsibleLabel: z.string().trim().max(160).optional(),
  laborCostCents: maintenanceFields.laborCostCents.nullable().optional(),
  currency: maintenanceFields.currency.nullable().optional(),
  recordSource: source.optional(),
  evidenceIds: z.array(z.string().cuid()).max(12).default([]),
  parts: z.array(z.object({
    partNumber: z.string().trim().max(120).optional(),
    name: z.string().trim().min(2).max(160),
    quantity: z.number().int().min(1).max(10_000).default(1),
    unitCostCents: z.number().int().min(0).max(100_000_000).optional()
  })).max(50).optional()
});

export const evidenceUploadHeadersSchema = z.object({
  fileName: z.string().trim().min(1).max(180).regex(/^[^/\\\u0000-\u001f]+$/),
  mimeType: z.enum(["application/pdf", "image/jpeg", "image/png", "image/webp"]),
  type: z.enum(["IMAGE", "PDF", "INVOICE", "OBD_REPORT"])
});

export const evidenceIdSchema = z.object({ id: z.string().cuid() });
export const evidenceReviewSchema = z.object({ result: z.enum(["SUPPORTED", "DISCREPANCY", "INSUFFICIENT"]), note: z.string().trim().min(10).max(2_000) });
export const disputeCreateSchema = z.object({
  reason: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(4_000),
  targetEntityType: z.enum(["MaintenanceRecord", "VehicleEvent", "VehicleMileageLog", "DiagnosticScan", "ServiceEvidence"]).optional(),
  targetEntityId: z.string().cuid().optional(),
  evidenceIds: z.array(z.string().cuid()).max(12).default([])
}).superRefine((value, context) => {
  if (Boolean(value.targetEntityType) !== Boolean(value.targetEntityId)) context.addIssue({ code: "custom", message: "targetEntityType and targetEntityId must be supplied together." });
});
export const disputeIdSchema = z.object({ id: z.string().cuid() });
export const disputeReviewSchema = z.object({ status: z.enum(["UNDER_REVIEW", "RESOLVED", "DISMISSED"]), reviewSummary: z.string().trim().min(10).max(2_000) });
export const workshopVerificationCreateSchema = z.object({ method: z.string().trim().min(3).max(80), referenceHash: z.string().regex(/^[a-f0-9]{64}$/i).optional() });
export const workshopVerificationReviewSchema = z.object({ status: z.enum(["VERIFIED", "REJECTED"]), note: z.string().trim().min(10).max(2_000), validUntil: z.coerce.date().optional() });

export const ownerReceiptSchema = z.object({
  outcome: z.enum(["RECEIVED", "NOT_RECEIVED"]),
  note: z.string().trim().max(1_000).optional()
});

export const thirdPartyCorroborationSchema = z.object({
  organizationId: z.string().cuid(),
  outcome: z.enum(["SUPPORTED", "DISCREPANCY", "INSUFFICIENT"]),
  note: z.string().trim().min(10).max(2_000),
  evidenceIds: z.array(z.string().cuid()).min(1).max(12)
});

export const independentInspectionSchema = z.object({
  organizationId: z.string().cuid(),
  outcome: z.enum(["SUPPORTED", "DISCREPANCY", "INSUFFICIENT"]),
  inspectedAt: z.coerce.date(),
  note: z.string().trim().min(10).max(2_000),
  evidenceIds: z.array(z.string().cuid()).min(1).max(12)
});

export const maintenanceDisputeSchema = z.object({
  reason: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(4_000),
  evidenceIds: z.array(z.string().cuid()).max(12).default([])
});

import type { RequestHandler } from "express";

import { asyncHandler } from "../../shared/utils/async-handler";
import { DocumentDuplicateDetectionService, EvidenceConsistencyService, IndependentInspectionService, MaintenanceDisputeService, ServiceVerificationService } from "./service-verification.service";

export const getMaintenanceServiceVerification: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const dossier = await ServiceVerificationService.get(id, response.locals.auth!, response.locals.requestId);
  response.setHeader("Cache-Control", "private, no-store");
  response.status(200).json({ success: true, data: { dossier } });
});

export const confirmMaintenanceReceipt: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const result = await ServiceVerificationService.confirmOwnerReceipt(id, response.locals.auth!, request.body, response.locals.requestId);
  response.status(201).json({ success: true, data: result });
});

export const corroborateMaintenance: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const { organizationId, ...input } = request.body as { organizationId: string; outcome: "SUPPORTED" | "DISCREPANCY" | "INSUFFICIENT"; note: string; evidenceIds: string[] };
  const result = await IndependentInspectionService.corroborate(id, response.locals.auth!, organizationId, input, response.locals.requestId);
  response.status(201).json({ success: true, data: result });
});

export const inspectMaintenance: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const { organizationId, ...input } = request.body as { organizationId: string; outcome: "SUPPORTED" | "DISCREPANCY" | "INSUFFICIENT"; inspectedAt: Date; note: string; evidenceIds: string[] };
  const result = await IndependentInspectionService.inspect(id, response.locals.auth!, organizationId, input, response.locals.requestId);
  response.status(201).json({ success: true, data: result });
});

export const disputeMaintenance: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const dispute = await MaintenanceDisputeService.open(id, response.locals.auth!, request.body, response.locals.requestId);
  response.status(201).json({ success: true, data: dispute });
});

export const analyzeMaintenanceConsistency: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const analysis = await ServiceVerificationService.analyzeConsistency(id, response.locals.auth!, response.locals.requestId);
  response.status(200).json({ success: true, data: { analysis } });
});

export const assessEvidenceDuplicates: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const assessment = await DocumentDuplicateDetectionService.forEvidence(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { assessment } });
});

export const assessMaintenanceConsistency: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const assessment = await EvidenceConsistencyService.assess(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { assessment } });
});

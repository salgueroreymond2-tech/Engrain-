import type { RequestHandler } from "express";

import { AppError } from "../../shared/errors/app-error";
import { asyncHandler } from "../../shared/utils/async-handler";
import { EvidenceVerificationService, VehicleDisputeService, VehicleTrustService, WorkshopIdentityService } from "./trust-engine.service";
import { evidenceUploadHeadersSchema } from "../trust/trust.schemas";
import { trustService } from "../trust/trust.service";
import { ServiceVerificationProjections } from "../service-verification/service-verification.service";

export const getVehicleTrust: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const report = await VehicleTrustService.get(id, response.locals.auth!);
  const verificationByRecord = await ServiceVerificationProjections.forVehicle(id);
  report.timeline = report.timeline.map((event) => event.type === "MAINTENANCE"
    ? { ...event, serviceVerification: verificationByRecord.get(event.id) ?? null }
    : event);
  response.setHeader("Cache-Control", "private, no-store");
  response.status(200).json({ success: true, data: { report } });
});

export const listVehicleTrustSignals: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const report = await VehicleTrustService.get(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { signals: report.signals } });
});

export const uploadVehicleEvidence: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  if (!Buffer.isBuffer(request.body) || request.body.length === 0) throw new AppError(422, "EVIDENCE_BODY_REQUIRED", "Send file bytes as application/octet-stream.");
  const encodedFileName = request.get("x-evidence-filename");
  let fileName = encodedFileName;
  if (encodedFileName) {
    try { fileName = decodeURIComponent(encodedFileName); } catch { /* validate the original header below */ }
  }
  const parsed = evidenceUploadHeadersSchema.safeParse({ fileName, mimeType: request.get("x-evidence-mime-type"), type: request.get("x-evidence-type") });
  if (!parsed.success) throw new AppError(422, "VALIDATION_ERROR", "Evidence metadata is invalid.", parsed.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })));
  const evidence = await EvidenceVerificationService.upload(id, response.locals.auth!, { ...parsed.data, bytes: request.body }, response.locals.requestId);
  response.status(201).json({ success: true, data: { evidence } });
});

export const createEvidenceLink: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const link = await EvidenceVerificationService.createLink(id, response.locals.auth!, response.locals.requestId);
  response.setHeader("Cache-Control", "private, no-store");
  response.status(200).json({ success: true, data: link });
});

export const reviewEvidence: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const review = await EvidenceVerificationService.review(id, response.locals.auth!, request.body, response.locals.requestId);
  response.status(201).json({ success: true, data: { review } });
});

export const createVehicleDispute: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const dispute = await VehicleDisputeService.open(id, response.locals.auth!, request.body, response.locals.requestId);
  response.status(201).json({ success: true, data: { dispute } });
});

export const listVehicleDisputes: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const disputes = await VehicleDisputeService.list(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { disputes } });
});

export const reviewVehicleDispute: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const dispute = await VehicleDisputeService.review(id, response.locals.auth!, request.body, response.locals.requestId);
  response.status(200).json({ success: true, data: { dispute } });
});

export const createWorkshopVerification: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const verification = await WorkshopIdentityService.request(id, response.locals.auth!, request.body, response.locals.requestId);
  response.status(201).json({ success: true, data: { verification } });
});

export const reviewWorkshopVerification: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const verification = await WorkshopIdentityService.review(id, response.locals.auth!, request.body, response.locals.requestId);
  response.status(200).json({ success: true, data: { verification } });
});

export const denyMaintenanceMutation: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const method = request.method === "DELETE" ? "DELETE" : "UPDATE";
  await trustService.denyMaintenanceMutation(id, response.locals.auth!, method, response.locals.requestId);
});

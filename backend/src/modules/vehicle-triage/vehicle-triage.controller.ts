import type { RequestHandler } from "express";

import { asyncHandler } from "../../shared/utils/async-handler";
import { vehicleTriageService } from "./vehicle-triage.service";

export const createVehicleTriage: RequestHandler = asyncHandler(async (request, response) => {
  const evaluation = await vehicleTriageService.evaluateReport(request.body, response.locals.auth!, response.locals.requestId);
  response.status(201).json({ success: true, data: { evaluation } });
});

export const getJevExecutionStatus: RequestHandler = asyncHandler(async (_request, response) => {
  const status = await vehicleTriageService.getExecutionStatus();
  response.status(200).json({ success: true, data: { jev: status } });
});

export const getVehicleTriage: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const evaluation = await vehicleTriageService.get(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { evaluation } });
});

export const reviewVehicleTriage: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const evaluation = await vehicleTriageService.review(id, request.body, response.locals.auth!, response.locals.requestId);
  response.status(200).json({ success: true, data: { evaluation } });
});

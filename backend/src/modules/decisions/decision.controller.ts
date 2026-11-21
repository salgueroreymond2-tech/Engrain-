import type { RequestHandler } from "express";

import { asyncHandler } from "../../shared/utils/async-handler";
import { decisionService } from "./decision.service";

export const createVehicleDecision: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const decision = await decisionService.create(id, request.body, response.locals.auth!, response.locals.requestId);
  response.status(201).json({ success: true, data: { decision } });
});

export const listVehicleDecisions: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const decisions = await decisionService.listVehicle(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { decisions } });
});

export const getDecision: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const decision = await decisionService.get(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { decision } });
});

export const reviewDecision: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const decision = await decisionService.review(id, response.locals.auth!, request.body, response.locals.requestId);
  response.status(200).json({ success: true, data: { decision } });
});

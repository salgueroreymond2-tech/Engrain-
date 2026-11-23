import type { RequestHandler } from "express";

import { asyncHandler } from "../../shared/utils/async-handler";
import { governanceService } from "./governance.service";

export const listModels: RequestHandler = asyncHandler(async (_request, response) => {
  const models = await governanceService.models(response.locals.auth!, response.locals.requestId);
  response.status(200).json({ success: true, data: { models } });
});

export const setModelApproval: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const model = await governanceService.setModelApproval(id, response.locals.auth!, request.body, response.locals.requestId);
  response.status(200).json({ success: true, data: { model } });
});

export const listDecisionLogs: RequestHandler = asyncHandler(async (_request, response) => {
  const logs = await governanceService.decisionLogs(response.locals.auth!, response.locals.validatedQuery, response.locals.requestId);
  response.status(200).json({ success: true, data: { decisionLogs: logs } });
});

export const listHumanReviews: RequestHandler = asyncHandler(async (_request, response) => {
  const reviews = await governanceService.humanReviews(response.locals.auth!, response.locals.validatedQuery.limit, response.locals.requestId);
  response.status(200).json({ success: true, data: { humanReviews: reviews } });
});

export const createHumanReview: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const humanReview = await governanceService.createHumanReview(id, response.locals.auth!, request.body, response.locals.requestId);
  response.status(201).json({ success: true, data: { humanReview } });
});

export const listRisks: RequestHandler = asyncHandler(async (_request, response) => {
  const risks = await governanceService.risks(response.locals.auth!, response.locals.validatedQuery.limit, response.locals.requestId);
  response.status(200).json({ success: true, data: { risks } });
});

export const listDataInventory: RequestHandler = asyncHandler(async (_request, response) => {
  const inventory = await governanceService.dataInventory(response.locals.auth!, response.locals.requestId);
  response.status(200).json({ success: true, data: { inventory } });
});

export const listPolicies: RequestHandler = asyncHandler(async (_request, response) => {
  const policies = await governanceService.policies(response.locals.auth!, response.locals.requestId);
  response.status(200).json({ success: true, data: { policies } });
});

export const listAuditLogs: RequestHandler = asyncHandler(async (_request, response) => {
  const auditLogs = await governanceService.auditLogs(response.locals.auth!, response.locals.validatedQuery.limit, response.locals.requestId);
  response.status(200).json({ success: true, data: { auditLogs } });
});

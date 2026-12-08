import type { RequestHandler } from "express";

import { asyncHandler } from "../../shared/utils/async-handler";
import { privacyGovernanceService } from "./privacy.service";

export const listPublishedPrivacyDocuments: RequestHandler = asyncHandler(async (_request, response) => {
  const documents = await privacyGovernanceService.publishedDocuments();
  response.status(200).json({ success: true, data: { documents } });
});

export const listPrivacyConsents: RequestHandler = asyncHandler(async (_request, response) => {
  const consents = await privacyGovernanceService.consents(response.locals.auth!.id);
  response.status(200).json({ success: true, data: { consents } });
});

export const setPrivacyConsent: RequestHandler = asyncHandler(async (request, response) => {
  const consent = await privacyGovernanceService.setConsent(response.locals.auth!.id, request.body, response.locals.requestId);
  response.status(201).json({ success: true, data: { consent } });
});

export const createPrivacyRequest: RequestHandler = asyncHandler(async (request, response) => {
  const privacyRequest = await privacyGovernanceService.createRequest(response.locals.auth!.id, request.body, response.locals.requestId);
  response.status(201).json({ success: true, data: { request: privacyRequest } });
});

export const listMyPrivacyRequests: RequestHandler = asyncHandler(async (_request, response) => {
  const requests = await privacyGovernanceService.myRequests(response.locals.auth!.id);
  response.status(200).json({ success: true, data: { requests } });
});

export const downloadPrivacyAccessExport: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const data = await privacyGovernanceService.accessExport(response.locals.auth!.id, id, response.locals.requestId);
  response.setHeader("Cache-Control", "private, no-store, max-age=0");
  response.setHeader("Pragma", "no-cache");
  response.setHeader("Content-Disposition", `attachment; filename="engrain-personal-data-${id}.json"`);
  response.status(200).type("application/json").send(JSON.stringify(data));
});

export const acknowledgePrivacyAccessExport: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const result = await privacyGovernanceService.acknowledgeAccessExport(response.locals.auth!.id, id, response.locals.requestId);
  response.status(200).json({ success: true, data: { request: result } });
});

export const listAdminPrivacyDocuments: RequestHandler = asyncHandler(async (_request, response) => {
  const documents = await privacyGovernanceService.adminDocuments(response.locals.auth!);
  response.status(200).json({ success: true, data: { documents } });
});

export const createPrivacyDocumentDraft: RequestHandler = asyncHandler(async (request, response) => {
  const document = await privacyGovernanceService.createDraft(response.locals.auth!, request.body, response.locals.requestId);
  response.status(201).json({ success: true, data: { document } });
});

export const discardPrivacyDocumentDraft: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  await privacyGovernanceService.discardDraft(id, response.locals.auth!, response.locals.requestId);
  response.status(200).json({ success: true, data: { id, discarded: true } });
});

export const publishPrivacyDocument: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const document = await privacyGovernanceService.publishDocument(id, response.locals.auth!, request.body, response.locals.requestId);
  response.status(200).json({ success: true, data: { document } });
});

export const listAdminPrivacyRequests: RequestHandler = asyncHandler(async (_request, response) => {
  const result = await privacyGovernanceService.adminRequests(response.locals.auth!, response.locals.validatedQuery);
  response.status(200).json({ success: true, data: result });
});

export const getDeletionImpact: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const impact = await privacyGovernanceService.deletionImpact(id, response.locals.auth!, response.locals.requestId);
  response.status(200).json({ success: true, data: { impact } });
});

export const reviewPrivacyRequest: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const result = await privacyGovernanceService.reviewRequest(id, response.locals.auth!, request.body, response.locals.requestId);
  response.status(200).json({ success: true, data: { request: result } });
});

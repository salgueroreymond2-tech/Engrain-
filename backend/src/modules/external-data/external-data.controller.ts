import type { RequestHandler } from "express";

import { AppError } from "../../shared/errors/app-error";
import { asyncHandler } from "../../shared/utils/async-handler";
import { externalDataService } from "./external-data.service";
import { manualDocumentUploadSchema } from "./external-data.schemas";

export const listExternalProviders: RequestHandler = asyncHandler(async (_request, response) => {
  const providers = await externalDataService.providers();
  response.status(200).json({ success: true, data: { providers } });
});

export const queryVehicleExternalData: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const query = await externalDataService.queryVehicle(id, response.locals.auth!, request.body, response.locals.requestId);
  response.status(201).json({ success: true, data: { query } });
});

export const queryPlateExternalData: RequestHandler = asyncHandler(async (request, response) => {
  const { plate, ...input } = request.body as { plate: { category?: string; code?: string; number: string }; providers?: never[]; mode: "MANUAL" | "SIMULATED" };
  const query = await externalDataService.queryPlate(plate, response.locals.auth!, input, response.locals.requestId);
  response.status(201).json({ success: true, data: { query } });
});

export const listVehicleExternalQueries: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const queries = await externalDataService.listForVehicle(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { queries } });
});

export const getExternalQuery: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const query = await externalDataService.getQuery(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { query } });
});

export const retryExternalQuery: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const query = await externalDataService.retry(id, response.locals.auth!, response.locals.requestId);
  response.status(201).json({ success: true, data: { query } });
});

export const attachExternalDocument: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  if (!Buffer.isBuffer(request.body) || request.body.length === 0) {
    throw new AppError(422, "DOCUMENT_BODY_REQUIRED", "Send the document as an application/octet-stream request body.");
  }
  const headers = {
    institution: request.get("x-document-institution"),
    type: request.get("x-document-type"),
    fileName: request.get("x-document-filename"),
    mimeType: request.get("x-document-mime-type"),
    sourceReference: request.get("x-document-source-reference"),
    observedAt: request.get("x-document-observed-at")
  };
  const parsed = manualDocumentUploadSchema.safeParse(headers);
  if (!parsed.success) {
    throw new AppError(422, "VALIDATION_ERROR", "The document metadata is invalid.", parsed.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })));
  }
  if (request.body.length > 25_000_000) throw new AppError(413, "DOCUMENT_TOO_LARGE", "The document exceeds the 25 MB limit.");

  const record = await externalDataService.attachManualDocument(id, response.locals.auth!, { ...parsed.data, bytes: request.body }, response.locals.requestId);
  response.status(201).json({ success: true, data: { record } });
});

export const createExternalDocumentLink: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const result = await externalDataService.createDocumentLink(id, response.locals.auth!, response.locals.requestId);
  response.setHeader("Cache-Control", "no-store");
  response.status(200).json({ success: true, data: result });
});

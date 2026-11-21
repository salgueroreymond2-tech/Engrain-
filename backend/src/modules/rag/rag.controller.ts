import type { RequestHandler } from "express";

import { asyncHandler } from "../../shared/utils/async-handler";
import { documentIngestionService } from "./document-ingestion.service";
import { ragService } from "./rag.service";

export const ingestKnowledgeDocument: RequestHandler = asyncHandler(async (request, response) => {
  const document = await documentIngestionService.ingest(request.body, response.locals.auth!, response.locals.requestId);
  response.status(201).json({ success: true, data: { document } });
});

export const getKnowledgeDocument: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const document = await documentIngestionService.getDocument(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { document } });
});

export const askKnowledge: RequestHandler = asyncHandler(async (request, response) => {
  const result = await ragService.ask(request.body, response.locals.auth!, response.locals.requestId);
  response.status(200).json({ success: true, data: result });
});

export const askVehicleKnowledge: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const result = await ragService.ask({ ...request.body, vehicleId: id }, response.locals.auth!, response.locals.requestId);
  response.status(200).json({ success: true, data: result });
});

export const getConversation: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const conversation = await ragService.conversation(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { conversation } });
});

export const listVehicleConversations: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const conversations = await ragService.listVehicleConversations(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { conversations } });
});

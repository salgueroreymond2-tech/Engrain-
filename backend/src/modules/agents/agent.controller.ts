import type { RequestHandler } from "express";

import { AppError } from "../../shared/errors/app-error";
import { asyncHandler } from "../../shared/utils/async-handler";
import { agentOrchestratorService } from "./agent-orchestrator.service";
import { plannedAgentsFor } from "./agent.roadmap";
import { workflowCatalog } from "./workflow.catalog";
import { executeAgent } from "./agent.execution";
import { agentExecutionParamsSchema, agentExecutionSchema } from "./agent.schemas";

export const listAgents: RequestHandler = asyncHandler(async (_request, response) => {
  response.status(200).json({ success: true, data: { agents: agentOrchestratorService.listAgents(response.locals.auth!), plannedAgents: plannedAgentsFor(response.locals.auth!.role) } });
});

export const listWorkflows: RequestHandler = asyncHandler(async (_request, response) => {
  response.status(200).json({ success: true, data: { workflows: workflowCatalog } });
});

export const executeRegisteredAgent: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = agentExecutionParamsSchema.parse(request.params);
  const input = agentExecutionSchema.parse(request.body);
  const result = await executeAgent(id, input, response.locals.auth!, response.locals.requestId as string | undefined);
  response.status(200).json({ success: true, data: result });
});

export const chatWithAgent: RequestHandler = asyncHandler(async (request, response) => {
  const input = request.body as Parameters<typeof agentOrchestratorService.chat>[0];
  if (!input.stream) {
    const data = await agentOrchestratorService.chat(input, response.locals.auth!, response.locals.requestId);
    response.status(200).json({ success: true, data });
    return;
  }

  response.status(200);
  response.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  response.setHeader("Cache-Control", "no-cache, no-transform");
  response.setHeader("Connection", "keep-alive");
  response.setHeader("X-Accel-Buffering", "no");
  response.flushHeaders();
  try {
    const data = await agentOrchestratorService.chat(input, response.locals.auth!, response.locals.requestId);
    // Emit only the final, schema-validated result after its citations have been checked.
    response.write(`event: result\ndata: ${JSON.stringify({ success: true, data })}\n\n`);
    response.write("event: done\ndata: [DONE]\n\n");
  } catch (error) {
    const appError = error instanceof AppError ? error : new AppError(500, "AI_REQUEST_FAILED", "The AI request could not be completed.");
    response.write(`event: error\ndata: ${JSON.stringify({ success: false, error: { code: appError.code, message: appError.message }, meta: { requestId: response.locals.requestId } })}\n\n`);
  } finally {
    response.end();
  }
});

export const listConversations: RequestHandler = asyncHandler(async (_request, response) => {
  const { limit } = response.locals.validatedQuery as { limit: number };
  const conversations = await agentOrchestratorService.listConversations(response.locals.auth!, limit);
  response.status(200).json({ success: true, data: { conversations } });
});

export const getConversation: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const conversation = await agentOrchestratorService.getConversation(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { conversation } });
});

export const getConversationMessages: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const messages = await agentOrchestratorService.getConversationMessages(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { messages } });
});

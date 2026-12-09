import { Router } from "express";
import type { RequestHandler } from "express";

import { authenticate, authorize } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import { AppError } from "../../shared/errors/app-error";
import { agentConversationIdSchema, agentConversationListSchema, agentChatSchema, agentExecutionParamsSchema, agentExecutionSchema } from "./agent.schemas";
import { consumeAgentRateLimit } from "./agent-rate-limit";
import { chatWithAgent, executeRegisteredAgent, getConversation, getConversationMessages, listAgents, listConversations, listWorkflows } from "./agent.controller";
import { getJevExecutionStatus } from "../vehicle-triage/vehicle-triage.controller";
import { z } from "zod";
import { asyncHandler } from "../../shared/utils/async-handler";
import { contextualInspectSchema } from "./contextual.queue";
import { contextualAgentService } from "./contextual.service";

export const agentRouter = Router();
const agentRateLimit: RequestHandler = (request, response, next) => {
  const actor = response.locals.auth!;
  if (!consumeAgentRateLimit(`${actor.id}:${request.ip}`)) {
    next(new AppError(429, "RATE_LIMITED", "The AI request limit has been reached."));
    return;
  }
  next();
};

agentRouter.use(authenticate);
agentRouter.post("/contextual/inspect", agentRateLimit, validate(contextualInspectSchema), asyncHandler(async (request, response) => {
  response.json({ success: true, data: await contextualAgentService.inspect(contextualInspectSchema.parse(request.body), response.locals.auth!) });
}));
agentRouter.get("/contextual/activity", asyncHandler(async (_request, response) => {
  response.json({ success: true, data: await contextualAgentService.activity(response.locals.auth!) });
}));
agentRouter.get("/contextual/tasks/:id", validate(z.object({ id: z.string().regex(/^ctx_[a-f0-9]{64}$/) }), "params"), asyncHandler(async (request, response) => {
  response.json({ success: true, data: await contextualAgentService.getTask(String(request.params.id), response.locals.auth!) });
}));
agentRouter.get("/agents", listAgents);
agentRouter.post("/agents/:id/execute", agentRateLimit, validate(agentExecutionParamsSchema, "params"), validate(agentExecutionSchema), executeRegisteredAgent);
agentRouter.get("/workflows", authorize("SUPER_ADMIN", "WORKSHOP_ADMIN"), listWorkflows);
agentRouter.get("/jev/status", getJevExecutionStatus);
agentRouter.post("/chat", agentRateLimit, validate(agentChatSchema), chatWithAgent);
agentRouter.get("/conversations", validate(agentConversationListSchema, "query"), listConversations);
agentRouter.get("/conversations/:id/messages", validate(agentConversationIdSchema, "params"), getConversationMessages);
agentRouter.get("/conversations/:id", validate(agentConversationIdSchema, "params"), getConversation);

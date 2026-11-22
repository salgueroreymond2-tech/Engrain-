import { Router } from "express";
import type { RequestHandler } from "express";

import { authenticate } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import { AppError } from "../../shared/errors/app-error";
import { agentConversationIdSchema, agentConversationListSchema, agentChatSchema } from "./agent.schemas";
import { consumeAgentRateLimit } from "./agent-rate-limit";
import { chatWithAgent, getConversation, getConversationMessages, listAgents, listConversations } from "./agent.controller";
import { getJevExecutionStatus } from "../vehicle-triage/vehicle-triage.controller";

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
agentRouter.get("/agents", listAgents);
agentRouter.get("/jev/status", getJevExecutionStatus);
agentRouter.post("/chat", agentRateLimit, validate(agentChatSchema), chatWithAgent);
agentRouter.get("/conversations", validate(agentConversationListSchema, "query"), listConversations);
agentRouter.get("/conversations/:id/messages", validate(agentConversationIdSchema, "params"), getConversationMessages);
agentRouter.get("/conversations/:id", validate(agentConversationIdSchema, "params"), getConversation);

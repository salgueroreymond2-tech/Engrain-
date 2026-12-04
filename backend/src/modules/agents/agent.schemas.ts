import { z } from "zod";

export const agentChatSchema = z.object({
  question: z.string().trim().min(3).max(3_000),
  vehicleId: z.string().trim().min(8).max(64).optional(),
  organizationId: z.string().trim().min(8).max(64).optional(),
  conversationId: z.string().trim().min(8).max(64).optional(),
  stream: z.boolean().default(false)
}).strict();

export const agentConversationIdSchema = z.object({ id: z.string().trim().min(8).max(64) });
export const agentConversationListSchema = z.object({ limit: z.coerce.number().int().min(1).max(100).default(30) });

export const agentExecutionParamsSchema = z.object({ id: z.string().regex(/^AG-\d{2}$/) }).strict();
export const agentExecutionSchema = z.object({
  vehicleId: z.string().cuid().optional(),
  organizationId: z.string().cuid().optional(),
  question: z.string().trim().min(3).max(800).optional()
}).strict().refine((input) => Boolean(input.vehicleId) !== Boolean(input.organizationId), {
  message: 'Provide exactly one authorized vehicle or workshop organization context.'
});

export const agentAnswerSchema = z.object({
  answer: z.string().trim().min(1).max(6_000),
  citationKeys: z.array(z.string().regex(/^S[1-9]\d{0,2}$/)).max(30),
  evidenceSufficient: z.boolean(),
  humanReviewRecommended: z.boolean(),
  limitations: z.array(z.string().trim().min(1).max(400)).max(12).default([])
}).strict();

export type AgentChatInput = z.infer<typeof agentChatSchema>;
export type AgentAnswer = z.infer<typeof agentAnswerSchema>;

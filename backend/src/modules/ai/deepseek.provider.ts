import { z } from "zod";

import { env } from "../../config/env";

export type DeepSeekToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};

export type DeepSeekMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content?: string | null;
  name?: string;
  tool_call_id?: string;
  tool_calls?: DeepSeekToolCall[];
};

export type DeepSeekFunctionTool = {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
};

export type DeepSeekUsage = { promptTokens?: number; completionTokens?: number; totalTokens?: number };
export type DeepSeekCompletion = {
  content: string | null;
  toolCalls: DeepSeekToolCall[];
  finishReason: string | null;
  model: string;
  modelVersion: string;
  usage?: DeepSeekUsage;
};

export type DeepSeekCompletionInput = {
  model?: string;
  messages: DeepSeekMessage[];
  tools?: DeepSeekFunctionTool[];
  structured?: boolean;
  stream?: boolean;
  maxTokens?: number;
};

export type DeepSeekProviderConfig = {
  apiKey?: string;
  baseUrl: string;
  standardModel: string;
  advancedModel: string;
  timeoutMs: number;
  maxOutputTokens: number;
};

const apiResponseSchema = z.object({
  model: z.string().optional(),
  choices: z.array(z.object({
    message: z.object({
      content: z.string().nullable().optional(),
      tool_calls: z.array(z.object({
        id: z.string(),
        type: z.literal("function"),
        function: z.object({ name: z.string(), arguments: z.string() })
      }).passthrough()).optional()
    }).passthrough(),
    finish_reason: z.string().nullable().optional()
  }).passthrough()).min(1),
  usage: z.object({ prompt_tokens: z.number().int().nonnegative().optional(), completion_tokens: z.number().int().nonnegative().optional(), total_tokens: z.number().int().nonnegative().optional() }).optional()
}).passthrough();

export class DeepSeekProviderError extends Error {
  constructor(readonly code: "NOT_CONFIGURED" | "TIMEOUT" | "HTTP_ERROR" | "INVALID_RESPONSE" | "OUTPUT_LIMIT", message: string, readonly status?: number) {
    super(message);
    this.name = "DeepSeekProviderError";
  }
}

export const deepSeekModelVersion = (model: string): string => {
  if (model === "deepseek-flash") return "DeepSeek-V4.1-Flash-1017";
  if (model === "deepseek-v4-pro") return "DeepSeek-V4-Pro-0813";
  return "provider-version-not-disclosed";
};

const numericUsage = (value: unknown): DeepSeekUsage | undefined => {
  const parsed = z.object({ prompt_tokens: z.number().int().nonnegative().optional(), completion_tokens: z.number().int().nonnegative().optional(), total_tokens: z.number().int().nonnegative().optional() }).safeParse(value);
  if (!parsed.success) return undefined;
  return {
    ...(parsed.data.prompt_tokens === undefined ? {} : { promptTokens: parsed.data.prompt_tokens }),
    ...(parsed.data.completion_tokens === undefined ? {} : { completionTokens: parsed.data.completion_tokens }),
    ...(parsed.data.total_tokens === undefined ? {} : { totalTokens: parsed.data.total_tokens })
  };
};

const versioned = (input: { content: string | null; toolCalls: DeepSeekToolCall[]; finishReason: string | null; model?: string; requestedModel: string; usage?: DeepSeekUsage }): DeepSeekCompletion => {
  const model = input.model || input.requestedModel;
  return { content: input.content, toolCalls: input.toolCalls, finishReason: input.finishReason, model, modelVersion: deepSeekModelVersion(model), ...(input.usage ? { usage: input.usage } : {}) };
};

/** OpenAI-compatible adapter for DeepSeek Chat Completions. It never executes tools itself. */
export class DeepSeekProvider {
  constructor(private readonly config: DeepSeekProviderConfig = {
    apiKey: env.DEEPSEEK_API_KEY,
    baseUrl: env.DEEPSEEK_API_BASE_URL ?? env.DEEPSEEK_BASE_URL,
    standardModel: env.DEEPSEEK_MODEL,
    advancedModel: env.DEEPSEEK_ADVANCED_MODEL,
    timeoutMs: env.DEEPSEEK_REQUEST_TIMEOUT_MS,
    maxOutputTokens: env.DEEPSEEK_MAX_OUTPUT_TOKENS
  }) {}

  isConfigured(): boolean { return Boolean(this.config.apiKey); }

  modelFor(tier: "STANDARD" | "ADVANCED" = "STANDARD"): string {
    return tier === "ADVANCED" ? this.config.advancedModel : this.config.standardModel;
  }

  async complete(input: DeepSeekCompletionInput): Promise<DeepSeekCompletion> {
    if (!this.config.apiKey) throw new DeepSeekProviderError("NOT_CONFIGURED", "DeepSeek is not configured.");
    const requestedModel = input.model ?? this.config.standardModel;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs);
    try {
      const response = await fetch(`${this.config.baseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.config.apiKey}` },
        signal: controller.signal,
        body: JSON.stringify({
          model: requestedModel,
          messages: input.messages,
          ...(input.tools?.length ? { tools: input.tools, tool_choice: "auto" } : {}),
          ...(input.structured ? { response_format: { type: "json_object" } } : {}),
          max_tokens: Math.min(Math.max(input.maxTokens ?? this.config.maxOutputTokens, 64), this.config.maxOutputTokens),
          temperature: 0.1,
          stream: input.stream ?? false
        })
      });
      if (!response.ok) throw new DeepSeekProviderError("HTTP_ERROR", "DeepSeek rejected the completion request.", response.status);
      if (input.stream) return await this.readStream(response, requestedModel);
      const parsed = apiResponseSchema.safeParse(await response.json());
      if (!parsed.success) throw new DeepSeekProviderError("INVALID_RESPONSE", "DeepSeek returned an invalid completion response.");
      const first = parsed.data.choices[0];
      if (first.finish_reason === "length") throw new DeepSeekProviderError("OUTPUT_LIMIT", "DeepSeek stopped at its output token limit.");
      return versioned({
        content: first.message.content ?? null,
        toolCalls: first.message.tool_calls ?? [],
        finishReason: first.finish_reason ?? null,
        model: parsed.data.model,
        requestedModel,
        usage: numericUsage(parsed.data.usage)
      });
    } catch (error) {
      if (error instanceof DeepSeekProviderError) throw error;
      if (controller.signal.aborted) throw new DeepSeekProviderError("TIMEOUT", "DeepSeek request timed out.");
      throw new DeepSeekProviderError("HTTP_ERROR", "DeepSeek could not be reached.");
    } finally {
      clearTimeout(timeout);
    }
  }

  private async readStream(response: Response, requestedModel: string): Promise<DeepSeekCompletion> {
    if (!response.body) throw new DeepSeekProviderError("INVALID_RESPONSE", "DeepSeek returned no streaming body.");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let content = "";
    let finishReason: string | null = null;
    let responseModel: string | undefined;
    let usage: DeepSeekUsage | undefined;
    const calls = new Map<number, { id: string; type: "function"; function: { name: string; arguments: string } }>();
    const consume = (line: string) => {
      if (!line.startsWith("data:")) return;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") return;
      let chunk: Record<string, unknown>;
      try { chunk = JSON.parse(payload) as Record<string, unknown>; }
      catch { throw new DeepSeekProviderError("INVALID_RESPONSE", "DeepSeek sent malformed streaming data."); }
      if (typeof chunk.model === "string") responseModel = chunk.model;
      usage = numericUsage(chunk.usage) ?? usage;
      const choices = Array.isArray(chunk.choices) ? chunk.choices as Array<Record<string, unknown>> : [];
      const first = choices[0];
      if (!first) return;
      if (typeof first.finish_reason === "string") finishReason = first.finish_reason;
      const delta = first.delta && typeof first.delta === "object" ? first.delta as Record<string, unknown> : {};
      if (typeof delta.content === "string") content += delta.content;
      const toolDeltas = Array.isArray(delta.tool_calls) ? delta.tool_calls as Array<Record<string, unknown>> : [];
      for (const item of toolDeltas) {
        const index = typeof item.index === "number" ? item.index : calls.size;
        const current = calls.get(index) ?? { id: "", type: "function" as const, function: { name: "", arguments: "" } };
        if (typeof item.id === "string") current.id = item.id;
        const fn = item.function && typeof item.function === "object" ? item.function as Record<string, unknown> : {};
        if (typeof fn.name === "string") current.function.name += fn.name;
        if (typeof fn.arguments === "string") current.function.arguments += fn.arguments;
        calls.set(index, current);
      }
    };
    try {
      let done = false;
      while (!done) {
        const result = await reader.read();
        done = result.done;
        buffer += decoder.decode(result.value, { stream: !done });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? "";
        for (const line of lines) consume(line);
      }
      if (buffer) consume(buffer);
    } catch (error) {
      if (error instanceof DeepSeekProviderError) throw error;
      throw new DeepSeekProviderError("INVALID_RESPONSE", "DeepSeek streaming response could not be read.");
    } finally {
      reader.releaseLock();
    }
    if (finishReason === "length") throw new DeepSeekProviderError("OUTPUT_LIMIT", "DeepSeek stopped at its output token limit.");
    return versioned({ content: content || null, toolCalls: [...calls.values()], finishReason, model: responseModel, requestedModel, usage });
  }
}

export const deepSeekProvider = new DeepSeekProvider();

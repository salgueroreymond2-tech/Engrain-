import { afterEach, describe, expect, it, vi } from "vitest";

import { DeepSeekProvider, DeepSeekProviderError, type DeepSeekProviderConfig } from "../ai/deepseek.provider";

const config = (overrides: Partial<DeepSeekProviderConfig> = {}): DeepSeekProviderConfig => ({
  apiKey: "test-only-secret",
  baseUrl: "https://api.deepseek.com",
  standardModel: "deepseek-flash",
  advancedModel: "deepseek-v4-pro",
  timeoutMs: 1_000,
  maxOutputTokens: 400,
  ...overrides
});

const response = (payload: unknown, status = 200) => new Response(JSON.stringify(payload), { status, headers: { "Content-Type": "application/json" } });

afterEach(() => vi.unstubAllGlobals());

describe("DeepSeekProvider", () => {
  it("validates and returns a function call without executing it", async () => {
    const fetchMock = vi.fn().mockResolvedValue(response({
      model: "deepseek-flash",
      choices: [{ finish_reason: "tool_calls", message: { content: null, tool_calls: [{ id: "call-1", type: "function", function: { name: "getVehicleHistory", arguments: "{}" } }] } }],
      usage: { prompt_tokens: 90, completion_tokens: 12, total_tokens: 102 }
    }));
    vi.stubGlobal("fetch", fetchMock);
    const provider = new DeepSeekProvider(config());
    const completion = await provider.complete({
      messages: [{ role: "user", content: "Consulta historial" }],
      tools: [{ type: "function", function: { name: "getVehicleHistory", description: "Read history", parameters: { type: "object", properties: {}, additionalProperties: false } } }]
    });

    expect(completion.toolCalls[0]?.function.name).toBe("getVehicleHistory");
    expect(completion.usage?.totalTokens).toBe(102);
    expect(completion.modelVersion).toBe("DeepSeek-V4.1-Flash-1017");
    expect(fetchMock).toHaveBeenCalledWith("https://api.deepseek.com/chat/completions", expect.objectContaining({
      headers: expect.objectContaining({ Authorization: "Bearer test-only-secret" }),
      body: expect.stringContaining('"tool_choice":"auto"')
    }));
  });

  it("selects the advanced model and requests JSON mode for a validated final response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(response({ model: "deepseek-v4-pro", choices: [{ finish_reason: "stop", message: { content: "{}" } }] }));
    vi.stubGlobal("fetch", fetchMock);
    const provider = new DeepSeekProvider(config());
    const completion = await provider.complete({ model: provider.modelFor("ADVANCED"), messages: [{ role: "user", content: "json" }], structured: true, maxTokens: 80 });
    const body = JSON.parse(fetchMock.mock.calls[0]![1]!.body as string) as Record<string, unknown>;

    expect(body.model).toBe("deepseek-v4-pro");
    expect(body.max_tokens).toBe(80);
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(completion.modelVersion).toBe("DeepSeek-V4-Pro-0813");
  });

  it("assembles streamed content before returning a completion", async () => {
    const streamText = [
      { model: "deepseek-flash", choices: [{ delta: { content: '{"answer":' } }] },
      { choices: [{ delta: { content: '"ok"}' }, finish_reason: "stop" }] }
    ].map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`).join("") + "data: [DONE]\n\n";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(streamText, { status: 200, headers: { "Content-Type": "text/event-stream" } })));
    const result = await new DeepSeekProvider(config()).complete({ messages: [{ role: "user", content: "json" }], stream: true, structured: true });
    expect(result.content).toBe('{"answer":"ok"}');
  });

  it("returns bounded provider errors without exposing response bodies", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("provider secret detail", { status: 429 })));
    await expect(new DeepSeekProvider(config()).complete({ messages: [{ role: "user", content: "hello" }] })).rejects.toMatchObject({ code: "HTTP_ERROR", status: 429 });
  });

  it("enforces the configured timeout", async () => {
    vi.stubGlobal("fetch", vi.fn((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
      init.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
    })));
    await expect(new DeepSeekProvider(config({ timeoutMs: 10 })).complete({ messages: [{ role: "user", content: "hello" }] })).rejects.toMatchObject<Partial<DeepSeekProviderError>>({ code: "TIMEOUT" });
  });

  it("keeps concurrent calls isolated", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => response({ model: "deepseek-flash", choices: [{ finish_reason: "stop", message: { content: "{}" } }] }));
    vi.stubGlobal("fetch", fetchMock);
    const provider = new DeepSeekProvider(config());
    const [first, second] = await Promise.all([
      provider.complete({ messages: [{ role: "user", content: "first" }], structured: true }),
      provider.complete({ messages: [{ role: "user", content: "second" }], structured: true })
    ]);
    expect(first.content).toBe("{}");
    expect(second.content).toBe("{}");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

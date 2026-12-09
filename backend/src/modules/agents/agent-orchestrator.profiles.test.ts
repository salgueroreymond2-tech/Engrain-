import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  let messageNumber = 0;
  const transaction = {
    aIMessage: { create: vi.fn(async ({ data }: { data: { role: string; content: string; provider?: string; model?: string } }) => ({ id: `message-${++messageNumber}`, ...data, createdAt: new Date() })) },
    aIResponseSource: { createMany: vi.fn() },
    aIQueryLog: { create: vi.fn(async () => ({ id: "query-log-1" })) },
    aIConversation: { update: vi.fn() }
  };
  return {
    transaction,
    prisma: {
      aIModelRegistry: { findFirst: vi.fn(async () => ({ id: "approved-model-1" })) },
      organizationMember: { findFirst: vi.fn(async () => ({ id: "membership-1" })) },
      aIConversation: {
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: "conversation-1", ...data })),
        findFirst: vi.fn(),
      },
      aIMessage: { findMany: vi.fn(async () => []) },
      $transaction: vi.fn(async (callback: (tx: typeof transaction) => unknown) => callback(transaction))
    },
    audit: vi.fn(),
    governance: vi.fn(),
    vehicleAccess: vi.fn()
  };
});

vi.mock("../../config/env", () => ({ env: {
  DEEPSEEK_EXTERNAL_DATA_MINIMIZATION_APPROVED: true,
  AI_AGENT_MAX_MODEL_CALLS: 2,
  AI_AGENT_MAX_TOOL_CALLS: 4,
  AI_AGENT_MAX_CONTEXT_CHARS: 20_000,
  DEEPSEEK_MAX_OUTPUT_TOKENS: 600
} }));
vi.mock("../../lib/prisma", () => ({ prisma: mocks.prisma }));
vi.mock("../../shared/services/audit.service", () => ({ writeAudit: mocks.audit }));
vi.mock("../governance/ai-governance-logging.service", () => ({ aiGovernanceLoggingService: { recordRagResponse: mocks.governance } }));
vi.mock("../vehicles/vehicle.service", () => ({ vehicleService: { accessFor: mocks.vehicleAccess } }));
vi.mock("../rag/rag.service", () => ({ ragService: { conversation: vi.fn() } }));
vi.mock("../rag/text-extraction.service", () => ({ promptInjectionSignals: vi.fn(() => []) }));
vi.mock("./agent.tools", () => ({
  agentToolService: {},
  redactProviderText: (value: string) => value.replace(/[A-Z0-9]{17}/gi, "[VIN omitido]"),
  findInjectedToolContent: () => false
}));

import { AgentOrchestratorService } from "./agent-orchestrator.service";
import { agentCatalog } from "./agent.catalog";

const generativeAgents = agentCatalog.filter((agent) => agent.catalogId !== "AG-07" || agent.roles?.includes("MECHANIC"));
const source = { sourceEntityType: "RagChunk", sourceEntityId: "source-1", documentId: "document-1", chunkId: "chunk-1", title: "Guía técnica", sourceType: "RAG_CHUNK", excerpt: "La guía indica revisar el sistema con los datos disponibles.", score: 0.94 };

const createHarness = (profileId: string, complete: ReturnType<typeof vi.fn>) => {
  const definition = agentCatalog.find((agent) => agent.id === profileId)!;
  const toolName = definition.toolNames[0];
  const provider = {
    isConfigured: () => true,
    modelFor: vi.fn((_tier: "STANDARD" | "ADVANCED") => "deepseek-flash"),
    complete
  };
  const tools = {
    definitionsFor: () => [{ type: "function" as const, function: { name: toolName, description: "authorized read-only test tool", parameters: { type: "object", properties: {}, additionalProperties: false } } }],
    execute: vi.fn(async () => ({ result: { summary: "technical context only" }, sources: [source] }))
  };
  return { service: new AgentOrchestratorService(provider, tools), tools, toolName, provider };
};

const toolCall = (name: string) => ({ id: "call-1", type: "function" as const, function: { name, arguments: "{}" } });
const successfulFinal = JSON.stringify({ answer: "La fuente describe una revisión técnica del sistema [S1].", citationKeys: ["S1"], evidenceSufficient: true, humanReviewRecommended: true, limitations: [] });

describe("generative catalog profiles", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.transaction.aIMessage.create.mockImplementation(async ({ data }) => ({ id: `message-${Math.random()}`, ...data, createdAt: new Date() }));
    mocks.prisma.aIModelRegistry.findFirst.mockResolvedValue({ id: "approved-model-1" });
    mocks.prisma.aIConversation.create.mockResolvedValue({ id: "conversation-1", vehicleId: "vehicle-12345", organizationId: null, title: "technical question" });
    mocks.vehicleAccess.mockResolvedValue("OWNER");
    mocks.governance.mockResolvedValue(undefined);
  });

  it("uses the approved standard model for a contextual history task despite multi-domain instructions", async () => {
    const complete = vi.fn();
    const harness = createHarness("vehicle-history", complete);
    harness.provider.modelFor.mockImplementation((tier) => tier === "STANDARD" ? "deepseek-flash" : "deepseek-v4-pro");
    mocks.prisma.aIModelRegistry.findFirst.mockImplementation(async ({ where }) => where.modelIdentifier === "deepseek-flash" ? { id: "approved-flash" } : null);
    complete.mockResolvedValueOnce({ content: null, toolCalls: [toolCall(harness.toolName)], finishReason: "tool_calls", model: "deepseek-flash", modelVersion: "test-version", usage: { totalTokens: 20 } })
      .mockResolvedValueOnce({ content: successfulFinal, toolCalls: [], finishReason: "stop", model: "deepseek-flash", modelVersion: "test-version", usage: { totalTokens: 30 } });
    const result = await harness.service.chat({ agentId: "vehicle-history", question: "Analiza el historial y el mantenimiento registrado", vehicleId: "vehicle-12345", stream: false }, { id: "owner-1", role: "VEHICLE_OWNER" }, "request", "ctx_server_task");
    expect(harness.provider.modelFor).toHaveBeenCalledWith("STANDARD");
    expect(mocks.prisma.aIModelRegistry.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ modelIdentifier: "deepseek-flash", status: "ACTIVE" }) }));
    expect(result.execution.provider).toBe("DEEPSEEK");
    expect(complete).toHaveBeenCalledTimes(2);
  });

  it.each([undefined, "ctx_server_task"])("keeps exact model approval checks with contextual task %s", async (contextualTaskId) => {
    const complete = vi.fn();
    const harness = createHarness("vehicle-history", complete);
    harness.provider.modelFor.mockImplementation((tier) => tier === "STANDARD" ? "deepseek-flash" : "deepseek-v4-pro");
    mocks.prisma.aIModelRegistry.findFirst.mockResolvedValue(null);
    const result = await harness.service.chat({ agentId: "vehicle-history", question: "Analiza el historial y el mantenimiento registrado", vehicleId: "vehicle-12345", stream: false }, { id: "owner-1", role: "VEHICLE_OWNER" }, undefined, contextualTaskId);
    expect(harness.provider.modelFor).toHaveBeenCalledWith(contextualTaskId ? "STANDARD" : "ADVANCED");
    expect(complete).not.toHaveBeenCalled();
    expect(result.execution.providerErrorCode).toBe("AI_MODEL_NOT_APPROVED");
  });

  it.each(generativeAgents)('$catalogId $name uses the approved generative profile, cites data and persists the execution', async (profile) => {
    const toolName = profile.toolNames[0];
    const complete = vi.fn()
      .mockResolvedValueOnce({ content: null, toolCalls: [toolCall(toolName)], finishReason: "tool_calls", model: "deepseek-flash", modelVersion: "test-version", usage: { totalTokens: 20 } })
      .mockResolvedValueOnce({ content: successfulFinal, toolCalls: [], finishReason: "stop", model: "deepseek-flash", modelVersion: "test-version", usage: { totalTokens: 30 } });
    const harness = createHarness(profile.id, complete);
    const actor = profile.id === "workshop-assistant" ? { id: "mechanic-1", role: "MECHANIC" as const } : { id: "owner-1", role: "VEHICLE_OWNER" as const };
    const input = profile.id === "workshop-assistant"
      ? { agentId: profile.id, question: "Resume las órdenes autorizadas", organizationId: "workshop-org-1", stream: false }
      : { agentId: profile.id, question: "Explica esta información técnica", vehicleId: "vehicle-12345", stream: false };

    const result = await harness.service.chat(input, actor, "request-1");

    expect(result.agent).toMatchObject({ id: profile.id, name: profile.name });
    expect(result.execution.provider).toBe("DEEPSEEK");
    expect(result.citations).toHaveLength(1);
    expect(complete).toHaveBeenCalledTimes(2);
    if (profile.catalogId === "AG-02") {
      expect(harness.tools.execute).toHaveBeenCalledWith("vehicle-knowledge-assistant", "retrieveAutomotiveKnowledge", {}, expect.objectContaining({ question: input.question }));
      const providerMessages = complete.mock.calls[0][0].messages;
      expect(JSON.stringify(providerMessages)).toContain("La guía indica revisar el sistema");
      expect(JSON.stringify(providerMessages)).not.toContain("document-1");
      expect(JSON.stringify(providerMessages)).not.toContain("chunk-1");
    }
    expect(mocks.prisma.$transaction).toHaveBeenCalledOnce();
    expect(mocks.transaction.aIQueryLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "COMPLETED", provider: "DEEPSEEK" }) }));
  });

  it.each(generativeAgents)('$catalogId $name reports provider failure, uses authorized local fallback and logs the failure', async (profile) => {
    const complete = vi.fn().mockRejectedValue(new Error("synthetic provider failure"));
    const harness = createHarness(profile.id, complete);
    const actor = profile.id === "workshop-assistant" ? { id: "mechanic-1", role: "MECHANIC" as const } : { id: "owner-1", role: "VEHICLE_OWNER" as const };
    const input = profile.id === "workshop-assistant"
      ? { agentId: profile.id, question: "Resume las órdenes autorizadas", organizationId: "workshop-org-1", stream: false }
      : { agentId: profile.id, question: "Explica esta información técnica", vehicleId: "vehicle-12345", stream: false };

    const result = await harness.service.chat(input, actor, "request-2");

    expect(result.execution.provider).toBe("LOCAL_EVIDENCE");
    expect(result.execution.fallbackUsed).toBe(true);
    expect(result.execution.providerErrorCode).toBe("DEEPSEEK_REQUEST_FAILED");
    expect(harness.tools.execute).toHaveBeenCalled();
    expect(mocks.transaction.aIQueryLog.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "COMPLETED", provider: "LOCAL_EVIDENCE", errorCode: "DEEPSEEK_REQUEST_FAILED" }) }));
  });

  it("does not expose workshop operations to an owner or call the model", async () => {
    const complete = vi.fn();
    const harness = createHarness("workshop-assistant", complete);
    await expect(harness.service.chat({ agentId: "workshop-assistant", question: "Resume las órdenes", organizationId: "workshop-org-1", stream: false }, { id: "owner-1", role: "VEHICLE_OWNER" }))
      .rejects.toMatchObject({ statusCode: 404, code: "AGENT_NOT_FOUND" });
    expect(complete).not.toHaveBeenCalled();
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });
});

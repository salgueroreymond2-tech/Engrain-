import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const config = vi.hoisted(() => ({ key: undefined as string | undefined }));
vi.mock("../../config/env", () => ({ env: { get N8N_WORKFLOW_API_KEY() { return config.key; } } }));

import { authenticateN8nWorkflow } from "./n8n-auth.middleware";

const app = express();
app.post("/workflow", authenticateN8nWorkflow, (_request, response) => response.status(200).json({ success: true }));

describe("n8n service authentication", () => {
  beforeEach(() => { config.key = "s".repeat(48); });

  it("rejects requests when service credentials are not configured", async () => {
    config.key = undefined;
    await request(app).post("/workflow").set("X-Engrain-Workflow-Key", "s".repeat(48)).expect(503);
  });

  it("rejects missing or invalid service credentials", async () => {
    await request(app).post("/workflow").expect(401);
    await request(app).post("/workflow").set("X-Engrain-Workflow-Key", "wrong").expect(401);
  });

  it("accepts the dedicated service key without a user JWT", async () => {
    await request(app).post("/workflow").set("X-Engrain-Workflow-Key", "s".repeat(48)).expect(200, { success: true });
  });
});

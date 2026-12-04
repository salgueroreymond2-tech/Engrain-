import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("../../lib/prisma", () => ({ prisma: { $queryRaw: query } }));

describe("health probes", () => {
  beforeEach(() => { vi.resetModules(); query.mockReset(); });
  it("reports liveness without connecting to the database", async () => {
    const { healthRouter, liveness } = await import("./health.router");
    const app = express(); app.get("/health", liveness); app.use("/api/v1/health", healthRouter);
    const result = await request(app).get("/health").expect(200);
    expect(result.body.data.status).toBe("ok");
    expect(query).not.toHaveBeenCalled();
  });
  it("checks readiness without exposing database errors", async () => {
    const { healthRouter } = await import("./health.router");
    const app = express(); app.use("/api/v1/health", healthRouter);
    query.mockRejectedValue(new Error("private database details"));
    const result = await request(app).get("/api/v1/health/ready").expect(503);
    expect(result.body.error.code).toBe("DATABASE_UNAVAILABLE");
    expect(JSON.stringify(result.body)).not.toContain("private database details");
  });
  it("returns ready when the database responds", async () => {
    const { healthRouter } = await import("./health.router");
    const app = express(); app.use("/api/v1/health", healthRouter);
    query.mockResolvedValue([{ '?column?': 1 }]);
    const result = await request(app).get("/api/v1/health/ready").expect(200);
    expect(result.body.data.status).toBe("ready");
  });
});

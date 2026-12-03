import request from "supertest";
import { describe, expect, it } from "vitest";

import { app } from "./app";

describe("GET /api/v1/health", () => {
  it("returns the standard health response without a database connection", async () => {
    const response = await request(app).get("/api/v1/health").expect(200);

    expect(response.body).toMatchObject({
      success: true,
      data: { service: "engrain-api", status: "ok" }
    });
    expect(response.body.data.timestamp).toEqual(expect.any(String));
    expect(response.headers["x-request-id"]).toEqual(expect.any(String));
  });

  it("publishes the OpenAPI document for the frontend team", async () => {
    const response = await request(app).get("/docs.json").expect(200);

    expect(response.body).toMatchObject({
      openapi: "3.0.3",
      info: { title: "ENGRAIN API" }
    });
    expect(response.body.paths).toHaveProperty("/vehicles");
    expect(response.body.paths).toHaveProperty("/rag/documents");
    expect(response.body.paths).toHaveProperty("/vehicles/{id}/decisions");
    expect(response.body.paths).toHaveProperty("/governance/models");
    expect(response.body.paths).toHaveProperty("/catalog/brands");
    expect(response.body.paths).toHaveProperty("/catalog/admin/imports");
    expect(response.body.paths).toHaveProperty("/vehicles/{id}/catalog-link");
    expect(response.body.paths).toHaveProperty("/triage-vehicular");
    expect(response.body.paths).toHaveProperty("/triage-vehicular/{id}/review");
    expect(response.body.paths).toHaveProperty("/ai/jev/status");
    expect(response.body.paths).toHaveProperty("/vehicles/{id}/history-coverage");
    expect(response.body.paths).toHaveProperty("/vehicles/{id}/history-gaps");
    expect(response.body.paths).toHaveProperty("/vehicles/{id}/maintenance-expectations");
    expect(response.body.paths).toHaveProperty("/governance/models/{id}/approval");
    expect(response.body.paths).toHaveProperty("/work-orders");
    expect(response.body.paths).toHaveProperty("/work-orders/{id}");
    expect(response.body.paths).toHaveProperty("/maintenances");
    expect(response.body.paths).toHaveProperty("/maintenances/{id}");
  });

  it("requires a JWT session before accessing vehicle triage", async () => {
    const response = await request(app).post("/api/v1/triage-vehicular").send({
      descripcionProblema: "Cambio de aceite programado",
      tipoVehiculo: "automóvil",
      origenReporte: "PROPIETARIO"
    }).expect(401);

    expect(response.body.error.code).toBe("AUTHENTICATION_REQUIRED");
  });

  it("requires a JWT session before querying vehicle history coverage", async () => {
    const response = await request(app).get("/api/v1/vehicles/caaaaaaaaaaaaaaaaaaaaaaaa/history-coverage").expect(401);
    expect(response.body.error.code).toBe("AUTHENTICATION_REQUIRED");
  });

  it("requires a JWT session before reading Jev execution status", async () => {
    const response = await request(app).get("/api/v1/ai/jev/status").expect(401);
    expect(response.body.error.code).toBe("AUTHENTICATION_REQUIRED");
  });

  it("requires a JWT session before accessing maintenance or work-order routes", async () => {
    await request(app).get("/api/v1/maintenances").expect(401);
    await request(app).delete("/api/v1/maintenances/caaaaaaaaaaaaaaaaaaaaaaaa").expect(401);
    await request(app).get("/api/v1/work-orders").expect(401);
  });

  it("requires a JWT session before reading or issuing vehicle verification certificates", async () => {
    const workspace = await request(app).get("/api/v1/vehicle-verifications/vehicles/caaaaaaaaaaaaaaaaaaaaaaaa/workspace").expect(401);
    const issue = await request(app).post("/api/v1/vehicle-verifications/caaaaaaaaaaaaaaaaaaaaaaaa/issue").expect(401);
    expect(workspace.body.error.code).toBe("AUTHENTICATION_REQUIRED");
    expect(issue.body.error.code).toBe("AUTHENTICATION_REQUIRED");
  });

  it("allows the configured frontend origin through CORS", async () => {
    const response = await request(app)
      .get("/api/v1/health")
      .set("Origin", "http://localhost:5173")
      .expect(200);

    expect(response.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    expect(response.headers["access-control-allow-credentials"]).toBe("true");
  });

  it("uses the standard error envelope for unknown API routes", async () => {
    const response = await request(app).get("/api/v1/not-a-route").expect(404);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "ROUTE_NOT_FOUND" }
    });
    expect(response.body.meta.requestId).toEqual(expect.any(String));
  });
});

import express from "express";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
const cache = vi.hoisted(() => new Map<string, unknown>());

vi.mock("../../config/env", () => ({ env: { EGOBYTES_ENABLED: true, EGOBYTES_API_KEY: "test-key" } }));
vi.mock("../../lib/prisma", () => ({ prisma: { vehicle: { findUnique: vi.fn().mockResolvedValue({ id: "car", plate: "ABC123", vin: null }) } } }));
vi.mock("../../shared/services/audit.service", () => ({ writeAudit: vi.fn().mockResolvedValue(undefined) }));
vi.mock("../vehicles/vehicle.service", () => ({ vehicleService: { accessFor: vi.fn().mockResolvedValue("OWNER"), update: vi.fn().mockResolvedValue({}) } }));
vi.mock("./egobytes-report-cache", () => ({ readSavedReport: vi.fn(async (id: string) => cache.get(id) ?? null), saveReport: vi.fn(async (id: string, data: unknown) => { cache.set(id, data); }) }));
import { createEgobytesReport, downloadEgobytesReport, egobytesPdfSchema, egobytesQuerySchema, egobytesSyncVinSchema, getEgobytesReport, syncSavedEgobytesVin } from "./egobytes-report.controller";
import { validate } from "../../middlewares/validate";
import { errorHandler } from "../../middlewares/error-handler";
import { vehicleService } from "../vehicles/vehicle.service";
import { prisma } from "../../lib/prisma";

const app = express();
app.use(express.json());
app.use((req, res, next) => { res.locals.auth = { id: req.get("x-test-actor") || "alice", role: "OWNER" }; next(); });
app.post("/vehicles/:id/report", validate(egobytesQuerySchema), createEgobytesReport);
app.get("/vehicles/:id/report", getEgobytesReport);
app.post("/vehicles/:id/report/sync-vin", validate(egobytesSyncVinSchema), syncSavedEgobytesVin);
app.post("/vehicles/:id/pdf", validate(egobytesPdfSchema), downloadEgobytesReport);
app.use(errorHandler);
afterEach(() => { cache.clear(); vi.unstubAllGlobals(); vi.mocked(vehicleService.accessFor).mockReset().mockResolvedValue("OWNER"); vi.mocked(vehicleService.update).mockReset().mockResolvedValue({} as never); vi.mocked(prisma.vehicle.findUnique).mockResolvedValue({ id: "car", plate: "ABC123", vin: null } as never); });

describe("report authorization and PDF", () => {
  const savedWithVin = () => ({ reportId: "a".repeat(64), checkedAt: "2026-12-01T00:00:00.000Z", plate: "ABC123", plateClass: "particular", data: { datos: { vehiculo: { placa: "ABC123", vin: "1hgcm82633a004352" } } } });

  it("exposes a pending saved VIN without mutating on GET, then synchronizes without calling the provider", async () => {
    cache.set("car", savedWithVin());
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    const loaded = await request(app).get("/vehicles/car/report").expect(200);
    expect(loaded.body.data.saved.vinSaveStatus).toBe("PENDING_SAVE");
    expect(vehicleService.update).not.toHaveBeenCalled();
    const synced = await request(app).post("/vehicles/car/report/sync-vin").send({}).expect(200);
    expect(synced.body.data).toEqual({ vinSaveStatus: "SAVED", savedVin: "1HGCM82633A004352" });
    expect(vehicleService.update).toHaveBeenCalledWith("car", expect.objectContaining({ id: "alice" }), { vin: "1HGCM82633A004352" }, undefined, { expectedPlate: "ABC123", vinSource: "EGOBYTES_REGISTRY" });
    vi.mocked(prisma.vehicle.findUnique).mockResolvedValue({ id: "car", plate: "ABC123", vin: "1HGCM82633A004352" } as never);
    await request(app).post("/vehicles/car/report/sync-vin").send({}).expect(200, { success: true, data: { vinSaveStatus: "ALREADY_SET", savedVin: "1HGCM82633A004352" } });
    expect(vehicleService.update).toHaveBeenCalledTimes(1);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("denies saved VIN synchronization to unrelated users and rejects client supplied identity", async () => {
    cache.set("car", savedWithVin());
    vi.mocked(vehicleService.accessFor).mockResolvedValue(null);
    await request(app).post("/vehicles/car/report/sync-vin").send({}).expect(404);
    await request(app).post("/vehicles/car/report/sync-vin").send({ vin: "1HGCM82633A004352" }).expect(422);
    expect(vehicleService.update).not.toHaveBeenCalled();
  });

  it("rejects an obsolete or mismatched saved plate and never replaces a different registered VIN", async () => {
    cache.set("car", savedWithVin());
    vi.mocked(prisma.vehicle.findUnique).mockResolvedValue({ id: "car", plate: "XYZ999", vin: null } as never);
    await request(app).post("/vehicles/car/report/sync-vin").send({}).expect(409);
    vi.mocked(prisma.vehicle.findUnique).mockResolvedValue({ id: "car", plate: "ABC123", vin: "1HGCM82633A004353" } as never);
    const conflict = await request(app).post("/vehicles/car/report/sync-vin").send({}).expect(200);
    expect(conflict.body.data).toEqual({ vinSaveStatus: "CONFLICT" });
    expect(vehicleService.update).not.toHaveBeenCalled();
    cache.set("car", { ...savedWithVin(), data: { datos: { vehiculo: { placa: "OTHER", vin: "1HGCM82633A004352" } } } });
    await request(app).post("/vehicles/car/report/sync-vin").send({}).expect(409);
  });

  it("does not invent a VIN when the saved provider data is invalid or absent", async () => {
    for (const vin of ["INVALID", null]) {
      cache.set("car", { ...savedWithVin(), data: { datos: { vehiculo: { placa: "ABC123", vin } } } });
      const response = await request(app).post("/vehicles/car/report/sync-vin").send({}).expect(200);
      expect(response.body.data.vinSaveStatus).toBe(vin ? "INVALID" : "NOT_AVAILABLE");
    }
    expect(vehicleService.update).not.toHaveBeenCalled();
  });
  it("does not contact provider if the vehicle is inaccessible", async () => {
    vi.mocked(vehicleService.accessFor).mockResolvedValue(null);
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    await request(app).post("/vehicles/car/report").send({ plateClass: "particular" }).expect(404);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("generates the PDF from the same query and isolates it by actor", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ datos: { vehiculo: { placa: "ABC123", marca: "TEST" }, propietarios: [{ nombre: "PERSONA DEMO" }], gravamenes: { posee: null } }, completitud: "parcial", cobrada: false }), { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    const report = await request(app).post("/vehicles/car/report").set("x-test-actor", "alice").send({ plateClass: "particular" }).expect(200);
    const reportId = report.body.data.reportId;
    const loaded = await request(app).get("/vehicles/car/report").set("x-test-actor", "alice").expect(200);
    expect(loaded.body.data.saved).toMatchObject({ reportId, report: { vehiculo: { marca: "TEST" } } });
    vi.mocked(vehicleService.accessFor).mockImplementation(async (_id, actor) => actor.id === "bob" ? null : "OWNER");
    await request(app).post("/vehicles/car/pdf").set("x-test-actor", "bob").send({ reportId }).expect(404);
    const pdf = await request(app).post("/vehicles/car/pdf").set("x-test-actor", "alice").send({ reportId }).expect(200);
    expect(pdf.headers["content-type"]).toContain("application/pdf");
    expect(pdf.headers["cache-control"]).toBe("no-store");
    expect(pdf.body.toString("ascii")).toContain("PERSONA DEMO");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("does not contact the provider when loading a saved report and keeps it after a failed update", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ datos: { vehiculo: { placa: "ABC123", marca: "TEST" } } }), { status: 200 })).mockResolvedValueOnce(new Response("", { status: 503 }));
    vi.stubGlobal("fetch", fetcher);
    await request(app).post("/vehicles/car/report").send({ plateClass: "particular" }).expect(200);
    await request(app).get("/vehicles/car/report").expect(200);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await request(app).post("/vehicles/car/report").send({ plateClass: "particular" }).expect(502);
    const loaded = await request(app).get("/vehicles/car/report").expect(200);
    expect(loaded.body.data.saved.report.vehiculo.marca).toBe("TEST");
  });
  it("does not display a saved report when the stored vehicle plate changes", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ datos: { vehiculo: { placa: "ABC123" } } }), { status: 200 })));
    await request(app).post("/vehicles/car/report").send({ plateClass: "particular" }).expect(200);
    vi.mocked(prisma.vehicle.findUnique).mockResolvedValue({ id: "car", plate: "XYZ999", vin: null } as never);
    const loaded = await request(app).get("/vehicles/car/report").expect(200);
    expect(loaded.body.data.saved).toBeNull();
  });
  it("rejects mismatched provider plates instead of attaching them to the vehicle", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ datos: { vehiculo: { placa: "XYZ999" } } }), { status: 200 })));
    await request(app).post("/vehicles/car/report").send({ plateClass: "particular" }).expect(502);
  });
  it("saves a valid VIN only after plate verification, with provenance", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ datos: { vehiculo: { placa: "ABC123", vin: "1hgcm82633a004352" } } }), { status: 200 })));
    const response = await request(app).post("/vehicles/car/report").send({ plateClass: "particular" }).expect(200);
    expect(response.body.data).toMatchObject({ vinSaveStatus: "SAVED", savedVin: "1HGCM82633A004352" });
    expect(vehicleService.update).toHaveBeenCalledWith("car", expect.objectContaining({ id: "alice" }), { vin: "1HGCM82633A004352" }, undefined, { expectedPlate: "ABC123", vinSource: "EGOBYTES_REGISTRY" });
  });
  it("never stores an invalid VIN, and returns a report when an existing VIN conflicts", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ datos: { vehiculo: { placa: "ABC123", vin: "INVALID" } } }), { status: 200 })).mockResolvedValueOnce(new Response(JSON.stringify({ datos: { vehiculo: { placa: "ABC123", vin: "1HGCM82633A004352" } } }), { status: 200 })));
    const invalid = await request(app).post("/vehicles/car/report").send({ plateClass: "particular" }).expect(200);
    expect(invalid.body.data.vinSaveStatus).toBe("INVALID");
    expect(vehicleService.update).not.toHaveBeenCalled();
    vi.mocked(vehicleService.update).mockRejectedValueOnce({ code: "P2002" });
    const conflict = await request(app).post("/vehicles/car/report").send({ plateClass: "particular" }).expect(200);
    expect(conflict.body.data.vinSaveStatus).toBe("CONFLICT");
    expect(conflict.body.data).not.toHaveProperty("savedVin");
  });
  it("does not replace an already registered VIN", async () => {
    vi.mocked(prisma.vehicle.findUnique).mockResolvedValue({ id: "car", plate: "ABC123", vin: "1HGCM82633A004352" } as never);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ datos: { vehiculo: { placa: "ABC123", vin: "1HGCM82633A004352" } } }), { status: 200 })));
    const response = await request(app).post("/vehicles/car/report").send({ plateClass: "particular" }).expect(200);
    expect(response.body.data.vinSaveStatus).toBe("ALREADY_SET");
    expect(vehicleService.update).not.toHaveBeenCalled();
  });
});

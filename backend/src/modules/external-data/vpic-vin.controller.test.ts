import express from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../lib/prisma", () => ({ prisma: { vehicle: { findUnique: vi.fn() } } }));
vi.mock("../../shared/services/audit.service", () => ({ writeAudit: vi.fn().mockResolvedValue(undefined) }));
vi.mock("../vehicles/vehicle.service", () => ({ vehicleService: { accessFor: vi.fn().mockResolvedValue("OWNER") } }));

import { errorHandler } from "../../middlewares/error-handler";
import { validate } from "../../middlewares/validate";
import { prisma } from "../../lib/prisma";
import { writeAudit } from "../../shared/services/audit.service";
import { vehicleService } from "../vehicles/vehicle.service";
import { decodeVehicleVin, emptyVinDecodeRequestSchema } from "./vpic-vin.controller";

const app = express();
app.use(express.json());
app.use((req, res, next) => { res.locals.auth = { id: req.get("x-test-actor") || "owner", role: "OWNER" }; res.locals.requestId = "request-test"; next(); });
app.post("/vehicles/:id/vin-decode", validate(emptyVinDecodeRequestSchema), decodeVehicleVin);
app.use(errorHandler);

beforeEach(() => {
  vi.mocked(prisma.vehicle.findUnique).mockResolvedValue({ id: "vehicle-1", vin: "5UXWX7C53BL123456", year: 2011 } as never);
  vi.mocked(vehicleService.accessFor).mockResolvedValue("OWNER");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.mocked(vehicleService.accessFor).mockReset().mockResolvedValue("OWNER");
  vi.mocked(prisma.vehicle.findUnique).mockReset().mockResolvedValue({ id: "vehicle-1", vin: "5UXWX7C53BL123456", year: 2011 } as never);
  vi.mocked(writeAudit).mockClear();
});

describe("vehicle VIN decode endpoint", () => {
  it("returns normalized external data to an authorized vehicle manager and audits only a VIN hash", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ Results: [{ Make: "BMW", Model: "X3", ModelYear: "2011", ErrorCode: "0" }] }), { status: 200 })));
    const result = await request(app).post("/vehicles/vehicle-1/vin-decode").send({}).expect(200);
    expect(result.body.data).toMatchObject({ provider: "NHTSA vPIC", status: "DECODED", make: "BMW", model: "X3", limitation: expect.any(String) });
    expect(result.headers["cache-control"]).toContain("no-store");
    const audit = vi.mocked(writeAudit).mock.calls[0][0];
    expect(audit.metadata).toMatchObject({ provider: "NHTSA_VPIC", outcome: "DECODED" });
    expect(audit.metadata).not.toHaveProperty("vin");
    expect(audit.metadata?.vinHash).not.toBe("5UXWX7C53BL123456");
  });

  it("rejects users without vehicle management access before calling NHTSA", async () => {
    vi.mocked(vehicleService.accessFor).mockResolvedValue("VIEW");
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    await request(app).post("/vehicles/vehicle-1/vin-decode").send({}).expect(404);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects invalid or missing VIN and strict-body violations before the provider call", async () => {
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    vi.mocked(prisma.vehicle.findUnique).mockResolvedValueOnce({ id: "vehicle-1", vin: "BAD", year: 2011 } as never);
    await request(app).post("/vehicles/vehicle-1/vin-decode").send({}).expect(422);
    await request(app).post("/vehicles/vehicle-1/vin-decode").send({ vin: "5UXWX7C53BL123456" }).expect(422);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("returns no-data status instead of treating an empty decode as a successful match", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ Results: [{ Make: "", Model: "", ErrorCode: "1", ErrorText: "VIN not found" }] }), { status: 200 })));
    const result = await request(app).post("/vehicles/vehicle-1/vin-decode").send({}).expect(200);
    expect(result.body.data).toMatchObject({ status: "NO_DATA", make: null, model: null, providerMessage: "VIN not found" });
  });

  it("maps provider errors and records a sanitized failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("timeout", "TimeoutError")));
    const result = await request(app).post("/vehicles/vehicle-1/vin-decode").send({}).expect(502);
    expect(result.body.error?.code ?? result.body.code).toBe("VIN_PROVIDER_TIMEOUT");
    expect(vi.mocked(writeAudit).mock.calls[0][0].metadata).toMatchObject({ provider: "NHTSA_VPIC", outcome: "FAILED", errorCode: "NHTSA_TIMEOUT" });
  });
});

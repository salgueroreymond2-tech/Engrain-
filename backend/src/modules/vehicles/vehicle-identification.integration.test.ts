import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { app } from "../../app";
import { prisma } from "../../lib/prisma";

const enabled = process.env.RUN_VEHICLE_ID_DB_TESTS === "true";
const integration = enabled ? describe : describe.skip;

integration("plate registration against isolated PostgreSQL", () => {
  let ownerToken = "";
  let otherToken = "";
  const vehicle = { make: "Marca test", model: "Modelo test", year: 2020, mileageKm: 1000 };
  const vin = `1HGCM82633A${randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase()}`;

  beforeAll(async () => {
    const db = new URL(process.env.DATABASE_URL ?? "");
    if (!["127.0.0.1", "localhost", "::1"].includes(db.hostname) || db.pathname !== "/engrain_vin_test") {
      throw new Error("These write tests require the local disposable engrain_vin_test database.");
    }
    const register = async () => {
      const response = await request(app).post("/api/v1/auth/register").send({ name: "Test owner", email: `${randomUUID()}@example.invalid`, password: "test-only-password" }).expect(201);
      return response.body.data.accessToken as string;
    };
    ownerToken = await register();
    otherToken = await register();
  });

  it("creates two plate-only vehicles, isolates them, and allows a missing VIN once", async () => {
    const first = await request(app).post("/api/v1/vehicles").set("Authorization", `Bearer ${ownerToken}`).send({ ...vehicle, plate: "TEST001" }).expect(201);
    const second = await request(app).post("/api/v1/vehicles").set("Authorization", `Bearer ${ownerToken}`).send({ ...vehicle, plate: "TEST002" }).expect(201);
    const firstId = first.body.data.vehicle.id as string;
    const secondId = second.body.data.vehicle.id as string;
    expect(first.body.data.vehicle.vin).toBeNull();
    expect(second.body.data.vehicle.vin).toBeNull();
    await request(app).get(`/api/v1/vehicles/${firstId}`).set("Authorization", `Bearer ${otherToken}`).expect(404);
    await request(app).patch(`/api/v1/vehicles/${firstId}`).set("Authorization", `Bearer ${otherToken}`).send({ vin }).expect(404);
    await request(app).patch(`/api/v1/vehicles/${firstId}`).set("Authorization", `Bearer ${ownerToken}`).send({ vin }).expect(200);
    await request(app).patch(`/api/v1/vehicles/${firstId}`).set("Authorization", `Bearer ${ownerToken}`).send({ vin }).expect(409);
    await request(app).patch(`/api/v1/vehicles/${secondId}`).set("Authorization", `Bearer ${ownerToken}`).send({ vin }).expect(409);
    await request(app).post("/api/v1/vehicles").set("Authorization", `Bearer ${ownerToken}`).send(vehicle).expect(422);
  });
});

afterAll(async () => { if (enabled) await prisma.$disconnect(); });

import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findVehicle: vi.fn(), memberships: vi.fn(), transaction: vi.fn(), updateMany: vi.fn(),
  findUpdated: vi.fn(), append: vi.fn(), audit: vi.fn()
}));

vi.mock("../../lib/prisma", () => ({ prisma: {
  vehicle: { findUnique: mocks.findVehicle },
  organizationMember: { findMany: mocks.memberships },
  $transaction: mocks.transaction
} }));
vi.mock("../../shared/services/audit.service", () => ({ writeAudit: mocks.audit }));
vi.mock("../trust-engine/vehicle-history-audit.service", () => ({ VehicleHistoryAuditService: { append: mocks.append } }));

import { createVehicleSchema, updateVehicleSchema } from "./vehicle.schemas";
import { vehicleService } from "./vehicle.service";

const details = { make: "Honda", model: "Civic", year: 2020 };
const vin = "1HGCM82633A004352";
const actor = { id: "owner", role: "VEHICLE_OWNER" as const };
const vehicle = { id: "vehicle", vin: null, plate: "ABC123", make: "Honda", model: "Civic", year: 2020, mileageKm: 0, exteriorColor: null, ownerships: [{ userId: "owner", organizationId: null }], accessGrants: [] };

describe("vehicle identification", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.findVehicle.mockResolvedValue(vehicle);
    mocks.memberships.mockResolvedValue([]);
    mocks.updateMany.mockResolvedValue({ count: 1 });
    mocks.findUpdated.mockResolvedValue({ ...vehicle, vin });
    mocks.transaction.mockImplementation(async (callback) => callback({ vehicle: { updateMany: mocks.updateMany, findUniqueOrThrow: mocks.findUpdated } }));
  });

  it("accepts a plate without inventing a VIN, while keeping VIN-only registration compatible", () => {
    expect(createVehicleSchema.parse({ ...details, plate: "ABC123" })).not.toHaveProperty("vin");
    expect(createVehicleSchema.parse({ ...details, vin: vin.toLowerCase() }).vin).toBe(vin);
    expect(createVehicleSchema.safeParse(details).success).toBe(false);
    expect(createVehicleSchema.safeParse({ ...details, plate: "ABC123", vin: "invalid" }).success).toBe(false);
    expect(updateVehicleSchema.safeParse({ vin: "invalid" }).success).toBe(false);
    expect(updateVehicleSchema.parse({ vin })).toEqual({ vin });
  });

  it("lets an owner add a pending VIN once and audits the change", async () => {
    await expect(vehicleService.update("vehicle", actor, { vin })).resolves.toMatchObject({ vin });
    expect(mocks.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "vehicle", vin: null } }));
    expect(mocks.append).toHaveBeenCalledOnce();
    expect(mocks.audit).toHaveBeenCalledOnce();
  });

  it("does not let an unrelated user add a VIN", async () => {
    await expect(vehicleService.update("vehicle", { ...actor, id: "other" }, { vin })).rejects.toMatchObject({ statusCode: 404 });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects overwriting an existing VIN and concurrent additions", async () => {
    mocks.findVehicle.mockResolvedValueOnce({ ...vehicle, vin });
    await expect(vehicleService.update("vehicle", actor, { vin })).rejects.toMatchObject({ code: "VIN_ALREADY_REGISTERED" });
    expect(mocks.transaction).not.toHaveBeenCalled();
    mocks.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(vehicleService.update("vehicle", actor, { vin })).rejects.toMatchObject({ code: "VIN_ALREADY_REGISTERED" });
    expect(mocks.audit).not.toHaveBeenCalled();
  });
  it("checks that the plate has not changed and records the external VIN source", async () => {
    await vehicleService.update("vehicle", actor, { vin }, undefined, { expectedPlate: "ABC123", vinSource: "EGOBYTES_REGISTRY" });
    expect(mocks.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "vehicle", vin: null, plate: "ABC123" } }));
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ metadata: expect.objectContaining({ vinSource: "EGOBYTES_REGISTRY" }) }), expect.anything());
    await expect(vehicleService.update("vehicle", actor, { vin }, undefined, { expectedPlate: "DIFFERENT", vinSource: "EGOBYTES_REGISTRY" })).rejects.toMatchObject({ code: "VEHICLE_PLATE_CHANGED" });
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ accessFor: vi.fn(), getById: vi.fn(), recordMileage: vi.fn(), createScan: vi.fn(), findScan: vi.fn(), lockVehicle: vi.fn(), createEvent: vi.fn(), transaction: vi.fn(), writeAudit: vi.fn() }));
vi.mock("../../lib/prisma", () => ({ prisma: { $transaction: mocks.transaction } }));
vi.mock("../vehicles/vehicle.service", () => ({ vehicleService: { accessFor: mocks.accessFor, getById: mocks.getById } }));
vi.mock("../trust/trust.service", () => ({ trustService: { recordMileage: mocks.recordMileage } }));
vi.mock("../../shared/services/audit.service", () => ({ writeAudit: mocks.writeAudit }));

import { DiagnosticService } from "./diagnostic.service";
import { SimulatedObdProvider } from "./simulated-obd.provider";
import { AppError } from "../../shared/errors/app-error";

describe("Aislamiento de lecturas simuladas", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.accessFor.mockResolvedValue("MANAGE");
    mocks.getById.mockResolvedValue({ vin: "1HGCM82633A004352", isSimulated: true });
    mocks.createScan.mockResolvedValue({ id: "scan-1" });
    mocks.createEvent.mockResolvedValue({});
    mocks.writeAudit.mockResolvedValue(undefined);
    mocks.transaction.mockImplementation(async (callback) => callback({ $queryRaw: mocks.lockVehicle, diagnosticScan: { create: mocks.createScan, findFirst: mocks.findScan }, vehicleEvent: { create: mocks.createEvent } }));
  });

  it("conserva la simulación identificada sin modificar el kilometraje ni generar un evento de kilometraje", async () => {
    const provider = new SimulatedObdProvider();
    const reading = await provider.read({ vehicleVin: "1HGCM82633A004352", scenario: "misfire" });
    await new DiagnosticService().persistReading("vehicle-1", { id: "admin-1", role: "SUPER_ADMIN" }, provider, reading);
    expect(mocks.createScan.mock.calls[0][0].data).toMatchObject({ isSimulated: true, physicalConnectionVerified: false, recordSource: "SIMULATED" });
    expect(mocks.recordMileage).not.toHaveBeenCalled();
  });

  it("rechaza una lectura cuya procedencia no coincide con el proveedor", async () => {
    const provider = new SimulatedObdProvider();
    const reading = await provider.read({ vehicleVin: "1HGCM82633A004352" });
    await expect(new DiagnosticService().persistReading("vehicle-1", { id: "admin-1", role: "SUPER_ADMIN" }, provider, { ...reading, isSimulated: false })).rejects.toMatchObject({ code: "OBD_SOURCE_MISMATCH" });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rechaza simulaciones en vehículos reales y de usuarios sin propiedad", async () => {
    const provider = new SimulatedObdProvider();
    const reading = await provider.read({ vehicleVin: "1HGCM82633A004352" });
    mocks.getById.mockResolvedValueOnce({ vin: reading.vin, isSimulated: false });
    await expect(new DiagnosticService().persistReading("vehicle-1", { id: "admin-1", role: "SUPER_ADMIN" }, provider, reading)).rejects.toMatchObject({ code: "SIMULATED_VEHICLE_REQUIRED" });
    await expect(new DiagnosticService().persistReading("vehicle-1", { id: "owner-1", role: "VEHICLE_OWNER" }, provider, reading)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("no permite consultar ni guardar lecturas para un vehículo ajeno", async () => {
    mocks.accessFor.mockRejectedValue(new AppError(404, "VEHICLE_NOT_FOUND", "El vehículo no está disponible."));
    const provider = new SimulatedObdProvider();
    const reading = await provider.read({ vehicleVin: "1HGCM82633A004352" });
    const service = new DiagnosticService();
    const actor = { id: "another-user", role: "MECHANIC" as const };
    await expect(service.persistReading("vehicle-1", actor, provider, reading)).rejects.toMatchObject({ statusCode: 404 });
    await expect(service.list("vehicle-1", actor)).rejects.toMatchObject({ statusCode: 404 });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("permite al dueño guardar simulaciones sólo en su vehículo de demostración", async () => {
    mocks.accessFor.mockResolvedValue("OWNER");
    const provider = new SimulatedObdProvider();
    const reading = await provider.read({ vehicleVin: "1HGCM82633A004352" });
    await new DiagnosticService().persistReading("vehicle-1", { id: "owner-1", role: "VEHICLE_OWNER" }, provider, reading);
    expect(mocks.createScan).toHaveBeenCalledOnce();
    expect(mocks.recordMileage).not.toHaveBeenCalled();
  });

  it("reutiliza el resultado de un reintento y rechaza cambiar el escenario con la misma clave", async () => {
    mocks.accessFor.mockResolvedValue("OWNER");
    const provider = new SimulatedObdProvider();
    const reading = await provider.read({ vehicleVin: "1HGCM82633A004352", scenario: "misfire" });
    const previous = { id: "scan-1", providerMetadata: { scenario: "misfire" } };
    mocks.findScan.mockResolvedValue(previous);
    const service = new DiagnosticService();
    const actor = { id: "owner-1", role: "VEHICLE_OWNER" as const };
    expect(await service.persistReading("vehicle-1", actor, provider, reading, undefined, "a-key")).toBe(previous);
    expect(mocks.createScan).not.toHaveBeenCalled();
    const other = await provider.read({ vehicleVin: "1HGCM82633A004352", scenario: "cooling" });
    await expect(service.persistReading("vehicle-1", actor, provider, other, undefined, "a-key")).rejects.toMatchObject({ code: "IDEMPOTENCY_CONFLICT" });
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ scan: vi.fn(), scans: vi.fn(), ownership: vi.fn(), workshop: vi.fn(), query: vi.fn(), execute: vi.fn(), transaction: vi.fn(), audit: vi.fn() }));
vi.mock("../../lib/prisma", () => {
  const client = { diagnosticScan: { findUnique: mocks.scan, findMany: mocks.scans }, vehicleOwnership: { findFirst: mocks.ownership }, workshop: { findFirst: mocks.workshop }, $queryRaw: mocks.query, $executeRaw: mocks.execute, $transaction: mocks.transaction };
  mocks.transaction.mockImplementation(async (callback) => callback(client));
  return { prisma: client };
});
vi.mock("../../shared/services/audit.service", () => ({ writeAudit: mocks.audit }));

import { DiagnosticShareService } from "./diagnostic-share.service";

const owner = { id: "owner-1", role: "VEHICLE_OWNER" as const };
const mechanic = { id: "mechanic-1", role: "MECHANIC" as const };
const service = new DiagnosticShareService();

describe("Compartición de diagnósticos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.scan.mockResolvedValue({ id: "scan-1", vehicleId: "vehicle-1" });
    mocks.ownership.mockResolvedValue({ id: "ownership-1" });
    mocks.workshop.mockResolvedValue({ id: "workshop-1", name: "Taller autorizado" });
    mocks.audit.mockResolvedValue(undefined);
  });

  it("rechaza compartir o consultar permisos si no es propietario actual", async () => {
    mocks.ownership.mockResolvedValue(null);
    await expect(service.grant("scan-1", "workshop-1", owner)).rejects.toMatchObject({ statusCode: 404 });
    await expect(service.list("scan-1", owner)).rejects.toMatchObject({ statusCode: 404 });
    expect(mocks.audit).not.toHaveBeenCalled();
  });

  it("concede acceso por informe y registra la acción", async () => {
    mocks.query.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: "share-1", grantedAt: new Date("2026-11-27T00:00:00Z") }]);
    const result = await service.grant("scan-1", "workshop-1", owner, "request-1");
    expect(result).toMatchObject({ id: "share-1", diagnosticId: "scan-1", workshopId: "workshop-1" });
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ actorUserId: owner.id, action: "ACCESS_GRANTED", entityType: "DiagnosticShare" }), expect.anything());
  });

  it("revoca únicamente el permiso específico y conserva el informe", async () => {
    mocks.query.mockResolvedValueOnce([]);
    mocks.execute.mockResolvedValueOnce(1);
    await service.revoke("scan-1", "share-1", owner);
    expect(mocks.execute).toHaveBeenCalledOnce();
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ action: "ACCESS_REVOKED", entityId: "share-1" }), expect.anything());
    expect(mocks.scan).toHaveBeenCalledOnce();
  });

  it("exige rol de taller y devuelve sólo informes autorizados con datos minimizados", async () => {
    await expect(service.sharedWithMe(owner)).rejects.toMatchObject({ statusCode: 403 });
    mocks.query.mockResolvedValueOnce([{ id: "share-1", diagnosticId: "scan-1", workshopId: "workshop-1", workshopName: "Taller autorizado", grantedAt: new Date() }]).mockResolvedValueOnce([]);
    mocks.scans.mockResolvedValueOnce([{ id: "scan-1", isSimulated: false, vehicle: { make: "Marca", model: "Modelo", year: 2020, isSimulated: false }, troubleCodes: [], measurements: [] }]);
    const reports = await service.sharedWithMe(mechanic);
    expect(reports).toHaveLength(1);
    expect(mocks.scans).toHaveBeenCalledWith(expect.objectContaining({ where: { id: { in: ["scan-1"] } }, select: expect.not.objectContaining({ rawPayload: true }) }));
    const sql = mocks.query.mock.calls[0][0].join(" ");
    expect(sql).toContain('m."status" = \'ACTIVE\'');
    expect(sql).toContain('s."revokedAt" IS NULL');
    expect(sql).toContain('vo."isCurrent" = true');
  });

  it("no consulta informes cuando el taller no tiene permisos activos", async () => {
    mocks.query.mockResolvedValueOnce([]);
    expect(await service.sharedWithMe(mechanic)).toEqual([]);
    expect(mocks.scans).not.toHaveBeenCalled();
  });

  it("rechaza observaciones sin permiso activo y conserva la trazabilidad", async () => {
    mocks.query.mockResolvedValueOnce([]);
    await expect(service.addObservation("share-1", { description: "Revisar sensor", idempotencyKey: "key-1" }, mechanic)).rejects.toMatchObject({ statusCode: 404 });
    expect(mocks.audit).not.toHaveBeenCalled();

    mocks.query.mockResolvedValueOnce([{ id: "share-1", diagnosticId: "scan-1", workshopId: "workshop-1", vehicleId: "vehicle-1" }]).mockResolvedValueOnce([{ id: "note-1", description: "Revisar sensor", workOrderId: null, createdAt: new Date() }]);
    const note = await service.addObservation("share-1", { description: "Revisar sensor", idempotencyKey: "key-1" }, mechanic);
    expect(note.id).toBe("note-1");
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ action: "CREATE", entityType: "DiagnosticObservation" }), expect.anything());
  });

  it("devuelve el mismo resultado al reintentar una observación sin duplicar auditoría", async () => {
    const share = { id: "share-1", diagnosticId: "scan-1", workshopId: "workshop-1", vehicleId: "vehicle-1" };
    const existing = { id: "note-1", description: "Revisar sensor", workOrderId: null, createdAt: new Date() };
    mocks.query.mockResolvedValueOnce([share]).mockResolvedValueOnce([]).mockResolvedValueOnce([existing]);
    expect(await service.addObservation("share-1", { description: "Revisar sensor", idempotencyKey: "key-1" }, mechanic)).toEqual(existing);
    expect(mocks.audit).not.toHaveBeenCalled();
  });
});

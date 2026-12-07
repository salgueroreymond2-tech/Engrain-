import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../lib/prisma";
import { assertIsolatedTestDatabase } from "../../shared/security/test-database-safety";
import { DiagnosticShareService } from "./diagnostic-share.service";

const integration = process.env.RUN_SHARE_DB_TESTS === "true" ? describe : describe.skip;

integration("Permisos por diagnóstico en PostgreSQL", () => {
  beforeAll(() => assertIsolatedTestDatabase(process.env.DATABASE_URL, process.env.RUN_SHARE_DB_TESTS, "engrain_test"));

  it("aísla talleres y deja de mostrar informes revocados o sin propietario vigente", async () => {
    const rollback = new Error("ROLLBACK_TEST_DATA");
    const unique = randomUUID().replace(/-/g, "");
    await expect(prisma.$transaction(async (tx) => {
      const [owner, mechanic, outsider] = await Promise.all([
        tx.user.create({ data: { name: "Owner test", email: `${unique}-owner@example.invalid`, passwordHash: "test-only", role: "VEHICLE_OWNER" } }),
        tx.user.create({ data: { name: "Mechanic test", email: `${unique}-mechanic@example.invalid`, passwordHash: "test-only", role: "MECHANIC" } }),
        tx.user.create({ data: { name: "Other mechanic", email: `${unique}-other@example.invalid`, passwordHash: "test-only", role: "MECHANIC" } })
      ]);
      const organization = await tx.organization.create({ data: { name: "Taller de prueba", type: "WORKSHOP", workshop: { create: { name: "Taller de prueba" } }, members: { create: { userId: mechanic.id, role: "MECHANIC" } } }, include: { workshop: true } });
      const otherOrganization = await tx.organization.create({ data: { name: "Otro taller de prueba", type: "WORKSHOP", workshop: { create: { name: "Otro taller" } }, members: { create: { userId: outsider.id, role: "MECHANIC" } } }, include: { workshop: true } });
      const vehicle = await tx.vehicle.create({ data: { vin: `1HGCM8263${unique.slice(0, 8).toUpperCase()}`, make: "TEST", model: "TEST", year: 2020, isSimulated: true } });
      const ownership = await tx.vehicleOwnership.create({ data: { vehicleId: vehicle.id, userId: owner.id, ownerKind: "USER" } });
      const scan = await tx.diagnosticScan.create({ data: { vehicleId: vehicle.id, performedByUserId: owner.id, source: "MANUAL", status: "SUCCESS", isSimulated: true, recordSource: "SIMULATED" } });
      // Use the same transaction for the real service so all fixtures and audit
      // records are rolled back together, even if an assertion fails.
      const database = { diagnosticScan: tx.diagnosticScan, vehicleOwnership: tx.vehicleOwnership, workshop: tx.workshop, $queryRaw: tx.$queryRaw.bind(tx), $transaction: async (callback: (client: typeof tx) => unknown) => callback(tx) } as unknown as typeof prisma;
      const service = new DiagnosticShareService(database);
      const share = await service.grant(scan.id, organization.workshop!.id, { id: owner.id, role: "VEHICLE_OWNER" });
      const shareId = share.id;
      const order = await tx.workOrder.create({ data: { reference: `TEST-${unique}`, vehicleId: vehicle.id, workshopId: organization.workshop!.id, organizationId: organization.id, createdByUserId: mechanic.id, title: "Orden ficticia" } });
      const otherOrder = await tx.workOrder.create({ data: { reference: `OTHER-${unique}`, vehicleId: vehicle.id, workshopId: otherOrganization.workshop!.id, organizationId: otherOrganization.id, createdByUserId: outsider.id, title: "Orden de otro taller" } });
      const observationInput = { description: "Observación ficticia para prueba", idempotencyKey: randomUUID(), workOrderId: order.id };
      await expect(service.addObservation(shareId, { ...observationInput, workOrderId: otherOrder.id }, { id: mechanic.id, role: "MECHANIC" })).rejects.toMatchObject({ statusCode: 404 });
      const note = await service.addObservation(shareId, observationInput, { id: mechanic.id, role: "MECHANIC" });
      const retry = await service.addObservation(shareId, observationInput, { id: mechanic.id, role: "MECHANIC" });
      expect(retry.id).toBe(note.id);
      await expect(service.addObservation(shareId, observationInput, { id: outsider.id, role: "MECHANIC" })).rejects.toMatchObject({ statusCode: 404 });

      const authorized = await service.sharedWithMe({ id: mechanic.id, role: "MECHANIC" });
      expect(authorized).toHaveLength(1);
      expect(authorized[0]).toMatchObject({ shareId, diagnostic: { id: scan.id, isSimulated: true } });
      expect(authorized[0].observations).toHaveLength(1);
      expect(await service.observations(scan.id, { id: owner.id, role: "VEHICLE_OWNER" })).toHaveLength(1);
      expect(await service.sharedWithMe({ id: outsider.id, role: "MECHANIC" })).toEqual([]);
      await expect(service.grant(scan.id, organization.workshop!.id, { id: outsider.id, role: "MECHANIC" })).rejects.toMatchObject({ statusCode: 404 });
      await tx.organizationMember.update({ where: { organizationId_userId: { organizationId: organization.id, userId: mechanic.id } }, data: { status: "SUSPENDED" } });
      expect(await service.sharedWithMe({ id: mechanic.id, role: "MECHANIC" })).toEqual([]);
      await tx.organizationMember.update({ where: { organizationId_userId: { organizationId: organization.id, userId: mechanic.id } }, data: { status: "ACTIVE" } });

      await service.revoke(scan.id, shareId, { id: owner.id, role: "VEHICLE_OWNER" });
      expect(await service.sharedWithMe({ id: mechanic.id, role: "MECHANIC" })).toEqual([]);
      expect(await service.observations(scan.id, { id: owner.id, role: "VEHICLE_OWNER" })).toHaveLength(1);
      await expect(service.addObservation(shareId, observationInput, { id: mechanic.id, role: "MECHANIC" })).rejects.toMatchObject({ statusCode: 404 });
      await service.grant(scan.id, organization.workshop!.id, { id: owner.id, role: "VEHICLE_OWNER" });
      await tx.vehicleOwnership.update({ where: { id: ownership.id }, data: { isCurrent: false } });
      expect(await service.sharedWithMe({ id: mechanic.id, role: "MECHANIC" })).toEqual([]);
      throw rollback;
    }, { timeout: 90_000 })).rejects.toBe(rollback);
  }, 120_000);
});

afterAll(async () => { if (process.env.RUN_SHARE_DB_TESTS === "true") await prisma.$disconnect(); });

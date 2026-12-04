import { randomUUID } from "node:crypto";
import type { Prisma, UserRole } from "@prisma/client";
import { Prisma as RuntimePrisma } from "../../../generated/service-verification-client-runtime";

import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAudit } from "../../shared/services/audit.service";

type Actor = { id: string; role: UserRole };
type ShareRow = { id: string; diagnosticId: string; workshopId: string; workshopName: string; grantedAt: Date };
type ObservationRow = { id: string; shareId: string; description: string; createdAt: Date; workshopName: string; authorName: string; workOrderId: string | null; workOrderReference: string | null };
type DbClient = Prisma.TransactionClient;

const requireOwner = async (client: DbClient, diagnosticId: string, actor: Actor, lock: boolean) => {
  const scan = await client.diagnosticScan.findUnique({ where: { id: diagnosticId }, select: { id: true, vehicleId: true } });
  if (!scan) throw new AppError(404, "DIAGNOSTIC_NOT_FOUND", "El diagnóstico no está disponible.");
  if (lock) await client.$queryRaw`SELECT "id" FROM "vehicles" WHERE "id" = ${scan.vehicleId} FOR UPDATE`;
  const ownership = await client.vehicleOwnership.findFirst({ where: { vehicleId: scan.vehicleId, userId: actor.id, isCurrent: true }, select: { id: true } });
  if (!ownership) throw new AppError(404, "DIAGNOSTIC_NOT_FOUND", "El diagnóstico no está disponible.");
  return scan;
};

export class DiagnosticShareService {
  constructor(private readonly database: typeof prisma = prisma) {}

  async workshops(_actor: Actor) {
    return this.database.workshop.findMany({ where: { isActive: true, organization: { isActive: true, type: "WORKSHOP" } }, select: { id: true, name: true }, orderBy: { name: "asc" }, take: 100 });
  }

  async list(diagnosticId: string, actor: Actor) {
    await requireOwner(this.database, diagnosticId, actor, false);
    return this.database.$queryRaw<ShareRow[]>`
      SELECT s."id", s."diagnosticId", s."workshopId", w."name" AS "workshopName", s."grantedAt"
      FROM "diagnostic_shares" s JOIN "workshops" w ON w."id" = s."workshopId"
      WHERE s."diagnosticId" = ${diagnosticId} AND s."revokedAt" IS NULL
      ORDER BY s."grantedAt" DESC LIMIT 100`;
  }

  async grant(diagnosticId: string, workshopId: string, actor: Actor, requestId?: string) {
    return this.database.$transaction(async (transaction) => {
      const scan = await requireOwner(transaction, diagnosticId, actor, true);
      const workshop = await transaction.workshop.findFirst({ where: { id: workshopId, isActive: true, organization: { isActive: true, type: "WORKSHOP" } }, select: { id: true, name: true } });
      if (!workshop) throw new AppError(404, "WORKSHOP_NOT_FOUND", "El taller no está disponible.");
      const id = randomUUID();
      const rows = await transaction.$queryRaw<Array<{ id: string; grantedAt: Date }>>`
        INSERT INTO "diagnostic_shares" ("id", "diagnosticId", "workshopId", "grantedById")
        VALUES (${id}, ${diagnosticId}, ${workshopId}, ${actor.id})
        ON CONFLICT ("diagnosticId", "workshopId") DO UPDATE
        SET "grantedById" = EXCLUDED."grantedById", "revokedAt" = NULL, "grantedAt" = CURRENT_TIMESTAMP
        RETURNING "id", "grantedAt"`;
      const share = rows[0];
      await writeAudit({ actorUserId: actor.id, vehicleId: scan.vehicleId, action: "ACCESS_GRANTED", entityType: "DiagnosticShare", entityId: share.id, requestId, metadata: { diagnosticId, workshopId } }, transaction);
      return { ...share, diagnosticId, workshopId, workshopName: workshop.name };
    });
  }

  async revoke(diagnosticId: string, shareId: string, actor: Actor, requestId?: string) {
    await this.database.$transaction(async (transaction) => {
      const scan = await requireOwner(transaction, diagnosticId, actor, true);
      const changed = await transaction.$executeRaw`
        UPDATE "diagnostic_shares" SET "revokedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${shareId} AND "diagnosticId" = ${diagnosticId} AND "revokedAt" IS NULL`;
      if (changed) await writeAudit({ actorUserId: actor.id, vehicleId: scan.vehicleId, action: "ACCESS_REVOKED", entityType: "DiagnosticShare", entityId: shareId, requestId, metadata: { diagnosticId } }, transaction);
    });
  }

  async observations(diagnosticId: string, actor: Actor) {
    await requireOwner(this.database, diagnosticId, actor, false);
    return this.database.$queryRaw<ObservationRow[]>`
      SELECT n."id", n."shareId", n."description", n."createdAt", n."workOrderId", w."name" AS "workshopName", u."name" AS "authorName", wo."reference" AS "workOrderReference"
      FROM "diagnostic_observations" n
      JOIN "diagnostic_shares" s ON s."id" = n."shareId"
      JOIN "workshops" w ON w."id" = s."workshopId"
      JOIN "users" u ON u."id" = n."createdById"
      LEFT JOIN "work_orders" wo ON wo."id" = n."workOrderId"
      WHERE s."diagnosticId" = ${diagnosticId}
      ORDER BY n."createdAt" DESC LIMIT 200`;
  }

  async addObservation(shareId: string, input: { description: string; idempotencyKey: string; workOrderId?: string }, actor: Actor, requestId?: string) {
    if (actor.role !== "WORKSHOP_ADMIN" && actor.role !== "MECHANIC") throw new AppError(403, "FORBIDDEN", "La consulta requiere un rol de taller.");
    return this.database.$transaction(async (transaction) => {
      const shares = await transaction.$queryRaw<Array<{ id: string; diagnosticId: string; workshopId: string; vehicleId: string }>>`
        SELECT s."id", s."diagnosticId", s."workshopId", d."vehicleId"
        FROM "diagnostic_shares" s
        JOIN "diagnostic_scans" d ON d."id" = s."diagnosticId"
        JOIN "workshops" w ON w."id" = s."workshopId" AND w."isActive" = true
        JOIN "organizations" o ON o."id" = w."organizationId" AND o."isActive" = true AND o."type" = 'WORKSHOP'
        JOIN "organization_members" m ON m."organizationId" = o."id" AND m."userId" = ${actor.id} AND m."status" = 'ACTIVE' AND m."role" IN ('WORKSHOP_ADMIN', 'MECHANIC')
        WHERE s."id" = ${shareId} AND s."revokedAt" IS NULL AND EXISTS (
          SELECT 1 FROM "vehicle_ownerships" vo WHERE vo."vehicleId" = d."vehicleId" AND vo."userId" = s."grantedById" AND vo."isCurrent" = true
        ) FOR SHARE OF s`;
      const share = shares[0];
      if (!share) throw new AppError(404, "DIAGNOSTIC_SHARE_NOT_FOUND", "El informe compartido no está disponible.");
      if (input.workOrderId) {
        const order = await transaction.workOrder.findFirst({ where: { id: input.workOrderId, vehicleId: share.vehicleId, workshopId: share.workshopId, status: { not: "CANCELLED" } }, select: { id: true } });
        if (!order) throw new AppError(404, "WORK_ORDER_NOT_FOUND", "La orden no corresponde a este vehículo y taller.");
      }
      const id = randomUUID();
      const inserted = await transaction.$queryRaw<Array<{ id: string; description: string; workOrderId: string | null; createdAt: Date }>>`
        INSERT INTO "diagnostic_observations" ("id", "shareId", "createdById", "workOrderId", "idempotencyKey", "description")
        VALUES (${id}, ${shareId}, ${actor.id}, ${input.workOrderId ?? null}, ${input.idempotencyKey}, ${input.description})
        ON CONFLICT ("shareId", "createdById", "idempotencyKey") DO NOTHING
        RETURNING "id", "description", "workOrderId", "createdAt"`;
      if (inserted.length) {
        await writeAudit({ actorUserId: actor.id, vehicleId: share.vehicleId, action: "CREATE", entityType: "DiagnosticObservation", entityId: inserted[0].id, requestId, metadata: { diagnosticId: share.diagnosticId, workshopId: share.workshopId, hasWorkOrder: Boolean(input.workOrderId) } }, transaction);
        return inserted[0];
      }
      const existing = await transaction.$queryRaw<Array<{ id: string; description: string; workOrderId: string | null; createdAt: Date }>>`
        SELECT "id", "description", "workOrderId", "createdAt" FROM "diagnostic_observations"
        WHERE "shareId" = ${shareId} AND "createdById" = ${actor.id} AND "idempotencyKey" = ${input.idempotencyKey}`;
      if (!existing[0] || existing[0].description !== input.description || existing[0].workOrderId !== (input.workOrderId ?? null)) throw new AppError(409, "IDEMPOTENCY_CONFLICT", "La solicitud ya se utilizó con otros datos.");
      return existing[0];
    });
  }

  async sharedWithMe(actor: Actor) {
    if (actor.role !== "WORKSHOP_ADMIN" && actor.role !== "MECHANIC") throw new AppError(403, "FORBIDDEN", "La consulta requiere un rol de taller.");
    return this.database.$transaction((transaction) => querySharedReports(transaction, actor));
  }
}

/** The caller owns the transaction, so authorization and projection share row locks. */
export const querySharedReports = async (transaction: DbClient, actor: Actor) => {
      // Lock granted rows while producing the projection so revocation cannot
      // commit between authorization and the read of the report.
      const rows = await transaction.$queryRaw<ShareRow[]>`
      SELECT s."id", s."diagnosticId", s."workshopId", w."name" AS "workshopName", s."grantedAt"
      FROM "diagnostic_shares" s
      JOIN "workshops" w ON w."id" = s."workshopId" AND w."isActive" = true
      JOIN "organizations" o ON o."id" = w."organizationId" AND o."isActive" = true AND o."type" = 'WORKSHOP'
      JOIN "organization_members" m ON m."organizationId" = o."id" AND m."userId" = ${actor.id} AND m."status" = 'ACTIVE' AND m."role" IN ('WORKSHOP_ADMIN', 'MECHANIC')
      JOIN "diagnostic_scans" d ON d."id" = s."diagnosticId"
      WHERE s."revokedAt" IS NULL AND EXISTS (
        SELECT 1 FROM "vehicle_ownerships" vo WHERE vo."vehicleId" = d."vehicleId" AND vo."userId" = s."grantedById" AND vo."isCurrent" = true
      ) ORDER BY s."grantedAt" DESC LIMIT 100 FOR SHARE OF s`;
      if (!rows.length) return [];
      const scans = await transaction.diagnosticScan.findMany({
      where: { id: { in: rows.map((row) => row.diagnosticId) } },
      select: { id: true, vehicleId: true, scannedAt: true, status: true, isSimulated: true, recordSource: true, physicalConnectionVerified: true,
        vehicle: { select: { make: true, model: true, year: true, isSimulated: true } },
        troubleCodes: { select: { code: true, status: true, severity: true, description: true }, orderBy: { code: "asc" } },
        measurements: { select: { metric: true, label: true, normalizedValue: true, rawValue: true, unit: true, capturedAt: true }, orderBy: { capturedAt: "asc" } } }
      });
      const observations = await transaction.$queryRaw<ObservationRow[]>`
        SELECT n."id", n."shareId", n."description", n."createdAt", n."workOrderId", w."name" AS "workshopName", u."name" AS "authorName", wo."reference" AS "workOrderReference"
        FROM "diagnostic_observations" n JOIN "diagnostic_shares" s ON s."id" = n."shareId"
        JOIN "workshops" w ON w."id" = s."workshopId" JOIN "users" u ON u."id" = n."createdById"
        LEFT JOIN "work_orders" wo ON wo."id" = n."workOrderId"
        WHERE n."shareId" IN (${RuntimePrisma.join(rows.map((row) => row.id))}) ORDER BY n."createdAt" DESC LIMIT 500`;
      const byId = new Map(scans.map((scan) => [scan.id, scan]));
      return rows.flatMap((row) => {
        const scan = byId.get(row.diagnosticId);
        return scan ? [{ shareId: row.id, workshopId: row.workshopId, workshopName: row.workshopName, grantedAt: row.grantedAt, observations: observations.filter((item) => item.shareId === row.id), diagnostic: { ...scan, isSimulated: scan.isSimulated || scan.vehicle.isSimulated } }] : [];
      });
};

export const diagnosticShareService = new DiagnosticShareService();

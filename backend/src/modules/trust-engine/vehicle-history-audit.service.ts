import type { Prisma } from "../../generated/prisma/client";

import { prisma } from "../../lib/prisma";
import { expectedAuditEntryHash, verifyAuditChain } from "./trust-engine.policies";

type Tx = Prisma.TransactionClient;

export const VehicleHistoryAuditService = {
  /** Per-vehicle row lock serializes sequence allocation; DB trigger prevents UPDATE/DELETE. */
  async append(transaction: Tx, input: { vehicleId: string; actorUserId?: string; organizationId?: string; action: string; entityType: string; entityId: string; snapshotHash: string }) {
    await transaction.$queryRaw`SELECT "id" FROM "vehicles" WHERE "id" = ${input.vehicleId} FOR UPDATE`;
    const previous = await transaction.vehicleHistoryAudit.findFirst({ where: { vehicleId: input.vehicleId }, orderBy: { sequence: "desc" }, select: { sequence: true, entryHash: true } });
    const sequence = (previous?.sequence ?? 0) + 1;
    const previousHash = previous?.entryHash ?? null;
    const entryHash = expectedAuditEntryHash({ sequence, snapshotHash: input.snapshotHash, previousHash });
    return transaction.vehicleHistoryAudit.create({ data: { ...input, sequence, previousHash, entryHash } });
  },

  async verify(vehicleId: string) {
    const entries = await prisma.vehicleHistoryAudit.findMany({ where: { vehicleId }, orderBy: { sequence: "asc" }, select: { id: true, sequence: true, actorUserId: true, organizationId: true, action: true, entityType: true, entityId: true, snapshotHash: true, previousHash: true, entryHash: true, createdAt: true } });
    return { ...verifyAuditChain(entries), entriesChecked: entries.length, entries };
  }
};

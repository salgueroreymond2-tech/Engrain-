import { createHash } from "node:crypto";
import type { Prisma } from "../../generated/prisma/client";

import { writeAudit } from "../../shared/services/audit.service";

const digest = (value: unknown): string => createHash("sha256").update(JSON.stringify(value)).digest("hex");

export class VehicleTriageAuditService {
  hashRequest(value: unknown): string {
    return digest(value);
  }

  hashResult(value: unknown): string {
    return digest(value);
  }

  async recordEvaluation(input: {
    actorUserId: string;
    organizationId: string | null;
    vehicleId?: string;
    entityId: string;
    requestId?: string;
    provider: string;
    model: string | null;
    mode: string;
    modeReason: string;
    fallbackUsed: boolean;
    safetyAlert: boolean;
    reportSource: string;
    inputIsSimulated: boolean;
    transaction: Prisma.TransactionClient;
  }): Promise<void> {
    await writeAudit({
      actorUserId: input.actorUserId,
      organizationId: input.organizationId ?? undefined,
      vehicleId: input.vehicleId,
      action: "AI_ANALYSIS_REQUESTED",
      entityType: "VehicleTriageEvaluation",
      entityId: input.entityId,
      requestId: input.requestId,
      metadata: {
        provider: input.provider,
        model: input.model,
        mode: input.mode,
        modeReason: input.modeReason,
        fallbackUsed: input.fallbackUsed,
        safetyAlert: input.safetyAlert,
        reportSource: input.reportSource,
        inputIsSimulated: input.inputIsSimulated
      }
    }, input.transaction);
  }
}

export const vehicleTriageAuditService = new VehicleTriageAuditService();

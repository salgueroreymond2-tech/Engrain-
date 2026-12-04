import { AppError } from "../../shared/errors/app-error";

type Actor = { id: string; role: string };
type MaintenanceRecord = { createdByUserId: string; recordSource: string };

export const assertOwnerMayCorrectMaintenance = (actor: Actor, record: MaintenanceRecord): void => {
  if (actor.role !== "VEHICLE_OWNER") return;
  if (record.createdByUserId !== actor.id || !["OWNER_DECLARED", "EVIDENCE_BACKED"].includes(record.recordSource)) {
    throw new AppError(403, "OWNER_CANNOT_CORRECT_RECORD", "Owners may only correct their own manual maintenance declarations.");
  }
};

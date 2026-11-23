export type ServiceStateInput = {
  isDisputed: boolean;
  evidenceCount: number;
  source: "OBD2_DEVICE" | "WORKSHOP_RECORDED" | "EVIDENCE_BACKED" | "OWNER_DECLARED" | "SIMULATED";
  ownerReceipt: { actorUserId: string; outcome: "RECEIVED" | "NOT_RECEIVED" } | null;
  thirdPartyCorroboration: { actorUserId: string; organizationId: string | null; outcome: string; evidenceCount: number } | null;
  independentInspection: { actorUserId: string; organizationId: string | null; outcome: string; evidenceCount: number } | null;
  recordAuthorId: string;
  recordOrganizationId: string | null;
};

export type ServiceVerificationState = "DECLARED" | "DOCUMENTED" | "CORROBORATED" | "INDEPENDENTLY_INSPECTED" | "DISPUTED";

/** A state describes the available corroboration, never mechanical condition or proof of work. */
export const deriveServiceVerificationState = (input: ServiceStateInput): ServiceVerificationState => {
  if (input.isDisputed) return "DISPUTED";
  const inspector = input.independentInspection;
  if (inspector?.outcome === "SUPPORTED" && inspector.evidenceCount > 0 && inspector.actorUserId !== input.recordAuthorId && inspector.organizationId !== input.recordOrganizationId) {
    return "INDEPENDENTLY_INSPECTED";
  }
  const thirdParty = input.thirdPartyCorroboration;
  const distinctOwnerReceipt = input.ownerReceipt?.outcome === "RECEIVED" && input.ownerReceipt.actorUserId !== input.recordAuthorId;
  if (input.evidenceCount > 0 && distinctOwnerReceipt && thirdParty?.outcome === "SUPPORTED" && thirdParty.evidenceCount > 0 && thirdParty.actorUserId !== input.recordAuthorId && thirdParty.organizationId !== input.recordOrganizationId) {
    return "CORROBORATED";
  }
  if (input.evidenceCount > 0 && input.source !== "SIMULATED") return "DOCUMENTED";
  return "DECLARED";
};

export type ConsistencyMileage = { mileageKm: number; at: Date; id?: string };
export type ConsistencyIssue = { code: "PROCEDURE_DATE_IN_FUTURE" | "PROCEDURE_DATE_AFTER_RECORDING" | "MILEAGE_CONTRADICTION" | "SAME_DATE_MILEAGE_CONFLICT" | "SIMULATED_DATA" | "EVIDENCE_REVIEW"; relatedRecordIds: string[]; message: string };

export const evaluateServiceConsistency = (input: {
  performedAt: Date | null;
  serverRecordedAt: Date;
  mileageKm: number | null;
  mileageLogs: ConsistencyMileage[];
  now?: Date;
  simulated?: boolean;
}): ConsistencyIssue[] => {
  const issues: ConsistencyIssue[] = [];
  const now = input.now ?? new Date();
  const procedureAt = input.performedAt;
  if (procedureAt && procedureAt.getTime() > now.getTime() + 5 * 60_000) {
    issues.push({ code: "PROCEDURE_DATE_IN_FUTURE", relatedRecordIds: [], message: "The declared procedure date is in the future and requires review." });
  }
  if (procedureAt && procedureAt.getTime() > input.serverRecordedAt.getTime() + 5 * 60_000) {
    issues.push({ code: "PROCEDURE_DATE_AFTER_RECORDING", relatedRecordIds: [], message: "The procedure date is later than its server registration date; verify both dates." });
  }
  if (input.mileageKm !== null && procedureAt) {
    const before = input.mileageLogs.filter((item) => item.at < procedureAt).sort((a, b) => b.at.getTime() - a.at.getTime())[0];
    const after = input.mileageLogs.filter((item) => item.at > procedureAt).sort((a, b) => a.at.getTime() - b.at.getTime())[0];
    if ((before && input.mileageKm < before.mileageKm) || (after && input.mileageKm > after.mileageKm)) {
      issues.push({ code: "MILEAGE_CONTRADICTION", relatedRecordIds: [before?.id, after?.id].filter((id): id is string => Boolean(id)), message: "The maintenance mileage conflicts with a time-ordered vehicle reading; context or correction may be needed." });
    }
    const sameDate = input.mileageLogs.filter((item) => item.at.toISOString().slice(0, 10) === procedureAt.toISOString().slice(0, 10) && item.mileageKm !== input.mileageKm);
    if (sameDate.length) issues.push({ code: "SAME_DATE_MILEAGE_CONFLICT", relatedRecordIds: sameDate.map((item) => item.id).filter((id): id is string => Boolean(id)), message: "Different vehicle readings exist on the procedure date; review the chronology." });
  }
  if (input.simulated) issues.push({ code: "SIMULATED_DATA", relatedRecordIds: [], message: "This maintenance is marked as demonstration data and must not be presented as a real service." });
  return issues;
};

export const detectDuplicateEvidenceHashes = (hashesByVehicle: Array<{ vehicleId: string; evidenceId: string; sha256: string }>) => {
  const counts = new Map<string, Set<string>>();
  for (const item of hashesByVehicle) counts.set(item.sha256, new Set([...(counts.get(item.sha256) ?? []), item.vehicleId]));
  return hashesByVehicle.map((item) => ({
    evidenceId: item.evidenceId,
    duplicate: (counts.get(item.sha256)?.size ?? 0) > 1 || hashesByVehicle.filter((other) => other.sha256 === item.sha256).length > 1,
    reusedAcrossVehicles: (counts.get(item.sha256)?.size ?? 0) > 1
  }));
};

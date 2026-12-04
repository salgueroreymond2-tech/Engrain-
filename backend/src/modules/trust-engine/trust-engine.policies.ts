import { createHash } from "node:crypto";
import { hashRecord } from "../../shared/security/integrity";

export type MileageReading = { mileageKm: number; recordedAt: Date; id?: string };
export type MileageReview = { detected: boolean; reasons: string[]; neighbors: { before?: MileageReading; after?: MileageReading } };

/** Finds date-ordered reversals on both sides, including backdated readings. This is a review signal, never a fraud finding. */
export const assessMileage = (readings: MileageReading[], candidate: MileageReading): MileageReview => {
  const existing = readings.filter((item) => !candidate.id || item.id !== candidate.id);
  const candidateTime = candidate.recordedAt.getTime();
  const before = existing.filter((item) => item.recordedAt.getTime() < candidateTime).sort((a, b) => b.recordedAt.getTime() - a.recordedAt.getTime())[0];
  const after = existing.filter((item) => item.recordedAt.getTime() > candidateTime).sort((a, b) => a.recordedAt.getTime() - b.recordedAt.getTime())[0];
  const sameTimestamp = existing.filter((item) => item.recordedAt.getTime() === candidateTime && item.mileageKm !== candidate.mileageKm);
  const reasons: string[] = [];
  if (before && candidate.mileageKm < before.mileageKm) reasons.push("The reported reading is lower than a dated prior reading; context or correction may be needed.");
  if (after && after.mileageKm < candidate.mileageKm) reasons.push("A later dated reading is lower than this reading; context or correction may be needed.");
  if (sameTimestamp.length > 0) reasons.push("Different readings share the same procedure timestamp; the order is ambiguous and review is needed.");
  return { detected: reasons.length > 0, reasons, neighbors: { before, after } };
};

export type TrustRecordEvidence = { evidenceCount: number; simulated?: boolean; disputed?: boolean; independentlyReviewed?: boolean; source: "OBD2_DEVICE" | "WORKSHOP_RECORDED" | "EVIDENCE_BACKED" | "OWNER_DECLARED" | "SIMULATED" };

/** No numeric vehicle-health score. A human document review does not certify that work occurred. */
export const trustStateFor = (record: TrustRecordEvidence): "NOT_AVAILABLE" | "OWNER_DECLARED" | "WORKSHOP_RECORDED" | "EVIDENCE_BACKED" | "INDEPENDENTLY_VERIFIED" | "DISPUTED" | "SIMULATED" => {
  if (record.simulated || record.source === "SIMULATED") return "SIMULATED";
  if (record.disputed) return "DISPUTED";
  if (record.independentlyReviewed) return "INDEPENDENTLY_VERIFIED";
  if (record.evidenceCount > 0 || record.source === "EVIDENCE_BACKED") return "EVIDENCE_BACKED";
  if (record.source === "WORKSHOP_RECORDED") return "WORKSHOP_RECORDED";
  return "OWNER_DECLARED";
};

export const emptyHistoryState = (recordCount: number): "NOT_AVAILABLE" | undefined => recordCount === 0 ? "NOT_AVAILABLE" : undefined;

export const evidenceFingerprint = (sha256: string): string => createHash("sha256").update(`evidence-reuse:${sha256}`).digest("hex");
export const signalFingerprint = (type: string, entityType?: string, entityId?: string, suffix?: string): string =>
  createHash("sha256").update([type, entityType ?? "", entityId ?? "", suffix ?? ""].join(":"), "utf8").digest("hex");

export type AuditChainEntry = { sequence: number; snapshotHash: string; previousHash: string | null; entryHash: string };
export const expectedAuditEntryHash = (entry: Pick<AuditChainEntry, "sequence" | "snapshotHash" | "previousHash">): string =>
  createHash("sha256").update(`${entry.sequence}:${entry.snapshotHash}:${entry.previousHash ?? "GENESIS"}`, "utf8").digest("hex");

export const verifyAuditChain = (entries: AuditChainEntry[]): { valid: boolean; invalidSequence?: number } => {
  let previousHash: string | null = null;
  for (const [index, entry] of entries.entries()) {
    if (entry.sequence !== index + 1 || entry.previousHash !== previousHash || expectedAuditEntryHash(entry) !== entry.entryHash) {
      return { valid: false, invalidSequence: entry.sequence };
    }
    previousHash = entry.entryHash;
  }
  return { valid: true };
};

export type FinalizedMaintenanceSnapshot = {
  id: string; vehicleId: string; version: number; recordSource: string; title: string; description: string | null;
  performedAt: Date | null; mileageKm: number | null; contentHash: string | null; finalizedHash: string | null;
  finalizedAt: Date | null; createdByUserId: string; organizationId: string | null; evidenceHashes: string[];
  contentHashVersion?: number;
  category?: string | null; responsibleType?: string | null; responsibleLabel?: string | null;
  laborCostCents?: number | null; currency?: string | null;
  parts?: Array<{ name: string; partNumber: string | null; quantity: number; unitCostCents: number | null }>;
  procedures?: Array<{ name: string; description: string | null; completedAt: Date | null }>;
};

export const finalizedMaintenanceHashesMatch = (record: FinalizedMaintenanceSnapshot): boolean => {
  if (!record.contentHash || !record.finalizedHash || !record.finalizedAt) return false;
  const base = { id: record.id, vehicleId: record.vehicleId, version: record.version, source: record.recordSource, title: record.title, description: record.description, performedAt: record.performedAt, mileageKm: record.mileageKm, evidenceHashes: [...record.evidenceHashes].sort() };
  const parts = [...(record.parts ?? [])].map(({ name, partNumber, quantity, unitCostCents }) => ({ name, partNumber, quantity, unitCostCents })).sort((a, b) => `${a.partNumber ?? ""}:${a.name}`.localeCompare(`${b.partNumber ?? ""}:${b.name}`));
  const version = record.contentHashVersion ?? 1;
  const contentHash = version >= 3
    ? hashRecord({
      ...base,
      category: record.category ?? null,
      responsibleType: record.responsibleType ?? null,
      responsibleLabel: record.responsibleLabel ?? null,
      laborCostCents: record.laborCostCents ?? null,
      currency: record.currency ?? null,
      contentHashVersion: version >= 4 ? 4 : 3,
      parts,
      ...(version >= 4 ? {
        procedures: [...(record.procedures ?? [])]
          .map(({ name, description, completedAt }) => ({ name, description, completedAt }))
          .sort((a, b) => `${a.name}:${a.completedAt?.toISOString() ?? ""}`.localeCompare(`${b.name}:${b.completedAt?.toISOString() ?? ""}`))
      } : {})
    })
    : version >= 2
      ? hashRecord({ ...base, contentHashVersion: 2, parts })
      : hashRecord(base);
  const finalizedHash = hashRecord({ contentHash, finalizedAt: record.finalizedAt, authorUserId: record.createdByUserId, organizationId: record.organizationId });
  return contentHash === record.contentHash && finalizedHash === record.finalizedHash;
};

export const isDocumentationGap = (previousAt: Date | null, currentAt: Date, thresholdDays = 180): boolean =>
  previousAt !== null && currentAt.getTime() - previousAt.getTime() > thresholdDays * 24 * 60 * 60 * 1_000;

export const hasPromptInjectionSignals = (content: string): boolean =>
  /ignore (all )?(previous|prior|above) instructions|reveal (the )?(system prompt|secrets)|override (the )?policy|execute (this|the) command|call (the )?tool/i.test(content);

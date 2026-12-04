import { createHmac, timingSafeEqual } from "node:crypto";

type SignatureFields = { id: string; seriesId: string; version: number; workshopId: string; publicToken: string };
type PublicCertificateFields = { id: string; seriesId: string; version: number; status: string; issuedAt: Date | null; revokedAt: Date | null; revocationReason: string | null; publicAccessRevokedAt: Date | null };

export const canIssueVehicleVerification = (role: string): boolean => role === "WORKSHOP_ADMIN";

export const signVehicleVerification = (secret: string, certificate: SignatureFields, issuedAt: Date, snapshotHash: string): string => {
  const key = createHmac("sha256", secret).update("engrain:vehicle-verification:signing-key:v1").digest();
  const payload = ["engrain-vehicle-verification:v1", certificate.id, certificate.seriesId, certificate.version, certificate.workshopId, certificate.publicToken, issuedAt.toISOString(), snapshotHash].join(":");
  return createHmac("sha256", key).update(payload).digest("hex");
};

export const verifyVehicleVerificationSignature = (secret: string, certificate: SignatureFields, issuedAt: Date, snapshotHash: string, signature: string): boolean => {
  const expected = Buffer.from(signVehicleVerification(secret, certificate, issuedAt, snapshotHash));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
};

export const publicVehicleVerificationView = (certificate: PublicCertificateFields, snapshot: Record<string, any>, integrityValid: boolean) => ({
  id: certificate.id,
  seriesId: certificate.seriesId,
  version: certificate.version,
  status: certificate.status,
  issuedAt: certificate.issuedAt,
  revokedAt: certificate.revokedAt,
  publicLinkRevoked: Boolean(certificate.publicAccessRevokedAt),
  integrityValid,
  workshop: { name: snapshot.workshop?.name ?? "Taller ENGRAIN" },
  vehicle: { make: snapshot.vehicle?.make, model: snapshot.vehicle?.model, year: snapshot.vehicle?.year, plateMasked: snapshot.vehicle?.plate ? String(snapshot.vehicle.plate).slice(0, 1) + "***" + String(snapshot.vehicle.plate).slice(-1) : null },
  checklist: Array.isArray(snapshot.checklist) ? snapshot.checklist.map((item: Record<string, unknown>) => ({ label: item.label, status: item.status, method: item.method, evidenceCount: Array.isArray(item.evidenceIds) ? item.evidenceIds.length : 0 })) : [],
  scope: snapshot.scope
});

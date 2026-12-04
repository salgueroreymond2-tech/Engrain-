import { describe, expect, it } from "vitest";
import { canIssueVehicleVerification, publicVehicleVerificationView, signVehicleVerification, verifyVehicleVerificationSignature } from "./vehicle-verification.policy";

const certificate = { id: "cert-1", seriesId: "VVC-1", version: 2, workshopId: "workshop-1", publicToken: "opaque-public-token" };
const issuedAt = new Date("2026-12-03T12:00:00.000Z");
const snapshotHash = "a".repeat(64);
const secret = "test-only-signing-secret";

describe("vehicle verification policy", () => {
  it("allows issuance only to workshop administrators", () => {
    expect(canIssueVehicleVerification("WORKSHOP_ADMIN")).toBe(true);
    expect(canIssueVehicleVerification("MECHANIC")).toBe(false);
    expect(canIssueVehicleVerification("VEHICLE_OWNER")).toBe(false);
  });

  it("binds the signature to the certificate identity, version, workshop, token, date, and snapshot", () => {
    const signature = signVehicleVerification(secret, certificate, issuedAt, snapshotHash);
    expect(verifyVehicleVerificationSignature(secret, certificate, issuedAt, snapshotHash, signature)).toBe(true);
    expect(verifyVehicleVerificationSignature(secret, { ...certificate, version: 3 }, issuedAt, snapshotHash, signature)).toBe(false);
    expect(verifyVehicleVerificationSignature(secret, { ...certificate, workshopId: "other-workshop" }, issuedAt, snapshotHash, signature)).toBe(false);
    expect(verifyVehicleVerificationSignature(secret, certificate, issuedAt, "b".repeat(64), signature)).toBe(false);
    expect(verifyVehicleVerificationSignature("different-secret", certificate, issuedAt, snapshotHash, signature)).toBe(false);
  });

  it("projects only privacy-safe fields in the public validation response", () => {
    const result = publicVehicleVerificationView({ ...certificate, status: "ISSUED", issuedAt, revokedAt: null, revocationReason: "private reason", publicAccessRevokedAt: null }, {
      scope: "Limited-scope statement",
      workshop: { name: "Taller autorizado", address: "private address" },
      vehicle: { id: "vehicle-id", vin: "1HGCM82633A004352", plate: "ABC123", make: "Honda", model: "Civic", year: 2020, ownerEmail: "owner@example.com" },
      inspection: { findings: "private findings" },
      checklist: [{ label: "Identidad", status: "REVIEWED", method: "DOCUMENT", note: "private note", evidenceIds: ["private-evidence-id"] }]
    }, true);

    expect(result.vehicle).toEqual({ make: "Honda", model: "Civic", year: 2020, plateMasked: "A***3" });
    expect(result.workshop).toEqual({ name: "Taller autorizado" });
    expect(result.checklist).toEqual([{ label: "Identidad", status: "REVIEWED", method: "DOCUMENT", evidenceCount: 1 }]);
    expect(result).not.toHaveProperty("snapshot");
    expect(JSON.stringify(result)).not.toContain("1HGCM82633A004352");
    expect(JSON.stringify(result)).not.toContain("owner@example.com");
    expect(JSON.stringify(result)).not.toContain("private note");
    expect(JSON.stringify(result)).not.toContain("private-evidence-id");
    expect(JSON.stringify(result)).not.toContain("private address");
    expect(result).not.toHaveProperty("revocationReason");
  });
});

import { describe, expect, it } from "vitest";

import { deriveServiceVerificationState, detectDuplicateEvidenceHashes, evaluateServiceConsistency } from "./service-verification.policy";

const stateInput = (patch: Partial<Parameters<typeof deriveServiceVerificationState>[0]> = {}) => ({
  isDisputed: false,
  evidenceCount: 0,
  source: "WORKSHOP_RECORDED" as const,
  ownerReceipt: null,
  thirdPartyCorroboration: null,
  independentInspection: null,
  recordAuthorId: "mechanic-1",
  recordOrganizationId: "workshop-1",
  ...patch
});

describe("service verification evidence states", () => {
  it("keeps a maintenance declared when there is no supporting evidence", () => {
    expect(deriveServiceVerificationState(stateInput())).toBe("DECLARED");
  });

  it("does not promote colluding owner and mechanic declarations to physical verification", () => {
    const state = deriveServiceVerificationState(stateInput({ ownerReceipt: { actorUserId: "owner-1", outcome: "RECEIVED" } }));
    expect(state).toBe("DECLARED");
    expect(state).not.toBe("INDEPENDENTLY_INSPECTED");
  });

  it("keeps simulation as a provenance flag rather than a verification state", () => {
    expect(deriveServiceVerificationState(stateInput({ source: "SIMULATED" }))).toBe("DECLARED");
  });

  it("does not treat the author or originating organization as an independent inspector", () => {
    const sameActor = deriveServiceVerificationState(stateInput({
      evidenceCount: 1,
      independentInspection: { actorUserId: "mechanic-1", organizationId: "workshop-2", outcome: "SUPPORTED", evidenceCount: 1 }
    }));
    const sameOrganization = deriveServiceVerificationState(stateInput({
      evidenceCount: 1,
      independentInspection: { actorUserId: "inspector-2", organizationId: "workshop-1", outcome: "SUPPORTED", evidenceCount: 1 }
    }));
    expect(sameActor).toBe("DOCUMENTED");
    expect(sameOrganization).toBe("DOCUMENTED");
  });

  it("requires the independent inspection itself to have evidence", () => {
    expect(deriveServiceVerificationState(stateInput({
      independentInspection: { actorUserId: "inspector-2", organizationId: "workshop-2", outcome: "SUPPORTED", evidenceCount: 0 }
    }))).toBe("DECLARED");
  });

  it("distinguishes documented, corroborated and independently inspected states", () => {
    expect(deriveServiceVerificationState(stateInput({ evidenceCount: 1 }))).toBe("DOCUMENTED");
    expect(deriveServiceVerificationState(stateInput({
      evidenceCount: 1,
      ownerReceipt: { actorUserId: "owner-1", outcome: "RECEIVED" },
      thirdPartyCorroboration: { actorUserId: "inspector-1", organizationId: "workshop-2", outcome: "SUPPORTED", evidenceCount: 1 }
    }))).toBe("CORROBORATED");
    expect(deriveServiceVerificationState(stateInput({
      independentInspection: { actorUserId: "inspector-1", organizationId: "workshop-2", outcome: "SUPPORTED", evidenceCount: 1 }
    }))).toBe("INDEPENDENTLY_INSPECTED");
  });

  it("gives an open dispute precedence over all verification evidence", () => {
    expect(deriveServiceVerificationState(stateInput({ isDisputed: true, evidenceCount: 1 }))).toBe("DISPUTED");
  });
});

describe("service consistency rules", () => {
  it("flags impossible dates and chronology-inconsistent mileage without accusing a person", () => {
    const now = new Date("2026-11-21T12:00:00.000Z");
    const issues = evaluateServiceConsistency({
      performedAt: new Date("2026-11-22T12:00:00.000Z"), serverRecordedAt: new Date("2026-11-21T12:00:00.000Z"),
      mileageKm: 80_000,
      mileageLogs: [{ id: "later", mileageKm: 70_000, at: new Date("2026-11-23T12:00:00.000Z") }],
      now
    });
    expect(issues.map((item) => item.code)).toContain("PROCEDURE_DATE_IN_FUTURE");
    expect(issues.map((item) => item.code)).toContain("PROCEDURE_DATE_AFTER_RECORDING");
    expect(issues.map((item) => item.code)).toContain("MILEAGE_CONTRADICTION");
    expect(issues.every((item) => !/fraud|fraudulent|guilty/i.test(item.message))).toBe(true);
  });

  it("detects exact evidence reuse, including cross-vehicle reuse, by hash only", () => {
    const result = detectDuplicateEvidenceHashes([
      { vehicleId: "vehicle-1", evidenceId: "invoice-1", sha256: "a".repeat(64) },
      { vehicleId: "vehicle-2", evidenceId: "invoice-2", sha256: "a".repeat(64) },
      { vehicleId: "vehicle-1", evidenceId: "photo-1", sha256: "b".repeat(64) },
      { vehicleId: "vehicle-1", evidenceId: "photo-2", sha256: "b".repeat(64) }
    ]);
    expect(result).toEqual([
      { evidenceId: "invoice-1", duplicate: true, reusedAcrossVehicles: true },
      { evidenceId: "invoice-2", duplicate: true, reusedAcrossVehicles: true },
      { evidenceId: "photo-1", duplicate: true, reusedAcrossVehicles: false },
      { evidenceId: "photo-2", duplicate: true, reusedAcrossVehicles: false }
    ]);
  });
});

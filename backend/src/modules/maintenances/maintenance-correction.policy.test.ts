import { describe, expect, it } from "vitest";
import { AppError } from "../../shared/errors/app-error";
import { assertOwnerMayCorrectMaintenance } from "./maintenance-correction.policy";

describe("owner maintenance correction policy", () => {
  it("allows the author to correct their own owner-declared record", () => {
    expect(() => assertOwnerMayCorrectMaintenance(
      { id: "owner-1", role: "VEHICLE_OWNER" },
      { createdByUserId: "owner-1", recordSource: "OWNER_DECLARED" },
    )).not.toThrow();
  });

  it("blocks another owner and workshop-authored records", () => {
    for (const record of [
      { createdByUserId: "owner-2", recordSource: "OWNER_DECLARED" },
      { createdByUserId: "owner-1", recordSource: "WORKSHOP_RECORDED" },
      { createdByUserId: "owner-1", recordSource: "OBD2_DEVICE" },
    ]) {
      try {
        assertOwnerMayCorrectMaintenance({ id: "owner-1", role: "VEHICLE_OWNER" }, record);
        throw new Error("expected correction to be denied");
      } catch (error) {
        expect(error).toBeInstanceOf(AppError);
        expect((error as AppError).statusCode).toBe(403);
      }
    }
  });

  it("keeps the existing non-owner service authorization path", () => {
    expect(() => assertOwnerMayCorrectMaintenance(
      { id: "mechanic-1", role: "MECHANIC" },
      { createdByUserId: "owner-1", recordSource: "WORKSHOP_RECORDED" },
    )).not.toThrow();
  });
});

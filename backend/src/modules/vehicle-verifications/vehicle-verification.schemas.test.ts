import { describe, expect, it } from "vitest";
import { createVehicleVerificationSchema } from "./vehicle-verification.schemas";

const base = { checklist: [{ key: "identity", label: "Identificación", status: "NOT_REVIEWED", method: "NOT_APPLICABLE", evidenceIds: [] }] };

describe("vehicle verification inputs", () => {
  it("requires an observation or evidence for a reviewed item", () => {
    const result = createVehicleVerificationSchema.safeParse({ checklist: [{ ...base.checklist[0], status: "REVIEWED", method: "VISUAL" }] });
    expect(result.success).toBe(false);
  });

  it("rejects duplicate evidence references and caps checklist length", () => {
    const duplicate = createVehicleVerificationSchema.safeParse({ checklist: [{ ...base.checklist[0], status: "REVIEWED", method: "DOCUMENT", evidenceIds: ["evidence-1", "evidence-1"] }] });
    const tooMany = createVehicleVerificationSchema.safeParse({ checklist: Array.from({ length: 31 }, (_unused, index) => ({ ...base.checklist[0], key: "item-" + index })) });
    expect(duplicate.success).toBe(false);
    expect(tooMany.success).toBe(false);
  });

  it("accepts an explicit not-reviewed item without implying clean history", () => {
    expect(createVehicleVerificationSchema.safeParse(base).success).toBe(true);
  });
});

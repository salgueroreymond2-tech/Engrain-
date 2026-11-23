import { describe, expect, it } from "vitest";

import { DecisionPolicyService } from "./decision-policy.service";
import { RuleBasedDecisionProvider } from "./rule-based-decision.provider";
import type { DecisionContext } from "./decision.types";

const baseContext = (overrides: Partial<DecisionContext> = {}): DecisionContext => ({
  vehicle: { id: "vehicle-1", make: "Honda", model: "Accord", year: 2020, mileageKm: 72_450, registeredOrganizationId: null },
  subjectType: "VEHICLE_INCIDENT",
  description: "Battery warning light and intermittent starting.",
  diagnostics: [],
  mileageLogs: [],
  maintenanceCount: 1,
  ...overrides
});

describe("RuleBasedDecisionProvider", () => {
  it("classifies electrical incidents without certifying vehicle condition", async () => {
    const result = await new RuleBasedDecisionProvider().decide(baseContext());

    expect(result).toMatchObject({ category: "ELECTRICAL", responsibleDepartment: "WORKSHOP_ELECTRICAL", provider: "RULE_BASED", model: "engrain-rules-v1" });
  });

  it("forces neutral mileage-inconsistency review through deterministic policy", async () => {
    const context = baseContext({
      description: "Review available history.",
      mileageLogs: [
        { id: "newer", mileageKm: 68_000, recordedAt: new Date("2026-02-01T00:00:00.000Z"), inconsistencyDetected: false, inconsistencyReason: null },
        { id: "older", mileageKm: 72_000, recordedAt: new Date("2026-01-01T00:00:00.000Z"), inconsistencyDetected: false, inconsistencyReason: null }
      ]
    });
    const proposed = { category: "GENERAL" as const, priority: "LOW" as const, responsibleDepartment: "HUMAN_REVIEW" as const, provider: "CLEF" as const, model: "clef" };
    const result = await new DecisionPolicyService().apply(context, proposed);

    expect(result).toMatchObject({ category: "HISTORY_INCONSISTENCY", priority: "HIGH", responsibleDepartment: "OWNER_AND_SUPERVISOR", requiresHumanReview: true });
    expect(result.recommendedAction.toLowerCase()).toContain("no atribuye intención");
    expect(result.reasonCodes).toContain("MILEAGE_MATHEMATICAL_INCONSISTENCY");
  });

  it("identifies insufficient evidence without inventing an automotive finding", async () => {
    const context = baseContext({ description: "No", diagnostics: [], mileageLogs: [], maintenanceCount: 0 });
    const proposed = await new RuleBasedDecisionProvider().decide(context);
    const result = await new DecisionPolicyService().apply(context, proposed);

    expect(result).toMatchObject({ category: "INSUFFICIENT_INFORMATION", requiresHumanReview: true });
  });
});

import { describe, expect, it } from "vitest";
import { evaluatePreventiveReminder } from "./preventive-reminders";

const now = new Date("2026-12-03T12:00:00.000Z");

describe("preventive reminder evaluator", () => {
  it("marks calendar deadlines overdue without inventing mileage", () => {
    expect(evaluatePreventiveReminder({ dueAt: new Date("2026-12-02T12:00:00.000Z"), currentMileageKm: null, now })).toMatchObject({ status: "OVERDUE", dueByDate: true, dueByMileage: false });
  });

  it("marks mileage and date thresholds upcoming deterministically", () => {
    expect(evaluatePreventiveReminder({ dueMileageKm: 20_000, currentMileageKm: 19_500, now }).status).toBe("UPCOMING");
    expect(evaluatePreventiveReminder({ dueAt: new Date("2026-12-20T12:00:00.000Z"), now }).status).toBe("UPCOMING");
  });

  it("does not infer a mileage state when the latest reading is absent", () => {
    expect(evaluatePreventiveReminder({ dueMileageKm: 20_000, currentMileageKm: null, now })).toMatchObject({ status: "UNKNOWN", dueByMileage: false });
    expect(evaluatePreventiveReminder({ dueMileageKm: 20_000, dueAt: new Date("2027-02-01T12:00:00.000Z"), currentMileageKm: null, now }).status).toBe("UNKNOWN");
  });

  it("respects a postponement while it remains in the future", () => {
    expect(evaluatePreventiveReminder({ dueAt: new Date("2026-12-01T12:00:00.000Z"), postponedUntil: new Date("2026-12-08T12:00:00.000Z"), now }).status).toBe("POSTPONED");
  });

  it("does not call a distant deadline upcoming", () => {
    expect(evaluatePreventiveReminder({ dueAt: new Date("2027-02-01T12:00:00.000Z"), dueMileageKm: 30_000, currentMileageKm: 10_000, now }).status).toBe("NOT_DUE");
  });
});

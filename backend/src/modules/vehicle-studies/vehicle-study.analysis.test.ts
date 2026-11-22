import { describe, expect, it } from "vitest";

import { detectMileageRegressions, findSourceConflicts } from "./vehicle-study.analysis";
import { renderVehicleStudyPdf } from "./vehicle-study.pdf";

describe("vehicle study evidence analysis", () => {
  it("sorts mileage observations by date and reports a neutral decrease for human review", () => {
    const result = detectMileageRegressions([
      { id: "later", mileageKm: 80_000, recordedAt: new Date("2026-02-01T00:00:00Z"), source: "WORKSHOP_RECORDED" },
      { id: "earlier", mileageKm: 90_000, recordedAt: new Date("2026-01-01T00:00:00Z"), source: "OWNER_DECLARED" }
    ]);

    expect(result.points.map((point) => point.id)).toEqual(["earlier", "later"]);
    expect(result.detected).toHaveLength(1);
    expect(result.detected[0]).toMatchObject({ type: "MILEAGE_DECREASE", earlier: { id: "earlier" }, later: { id: "later" } });
    expect(result.detected[0].message).toContain("requiere revisión");
    expect(result.detected[0].message).not.toMatch(/fraude|fraudulento|culpable/i);
  });

  it("retains competing values and source names without choosing a winner", () => {
    const conflicts = findSourceConflicts([
      { sourceName: "HACIENDA", sourceEntityId: "a", result: { fiscalValue: 12_000_000 } },
      { sourceName: "MANUAL_DOCUMENT", sourceEntityId: "b", result: { fiscalValue: 11_500_000 } }
    ], ["fiscalValue"]);

    expect(conflicts).toEqual([{ field: "fiscalValue", values: [
      { source: "HACIENDA", sourceEntityId: "a", value: 12_000_000 },
      { source: "MANUAL_DOCUMENT", sourceEntityId: "b", value: 11_500_000 }
    ] }]);
  });

  it("does not flag equal values as a conflict", () => {
    expect(findSourceConflicts([
      { sourceName: "A", result: { status: "ACTIVE" } },
      { sourceName: "B", result: { status: "ACTIVE" } }
    ], ["status"])).toEqual([]);
  });
});

describe("vehicle study PDF", () => {
  it("renders a valid PDF and visibly marks simulated reports", () => {
    const pdf = renderVehicleStudyPdf({
      id: "study-demo", status: "PARTIAL", isSimulated: true, createdAt: new Date("2026-11-21T00:00:00Z"),
      vehicle: { make: "Honda", model: "Accord", year: 2020, vin: "SIMULATED-VIN" },
      sections: [{ key: "INFRACTIONS", label: "Infracciones", status: "SIMULATED_ONLY", result: { infractionCount: 0 }, isSimulated: true }]
    });

    const content = pdf.toString("ascii");
    expect(content.startsWith("%PDF-1.4")).toBe(true);
    expect(content).toContain("INFORME DE DEMOSTRACION - DATOS SIMULADOS");
    expect(content).toContain("consulta institucional real.");
    expect(content).toContain("%%EOF");
  });
});

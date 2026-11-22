import { describe, expect, it } from "vitest";

import {
  calculateHistoryCoverage,
  type CoverageAnalysisInput,
  type CoverageExpectation,
  type CoverageMaintenanceRecord,
  type CoverageMileagePoint
} from "./history-coverage.analysis";

const at = (value: string) => new Date(value);

const expectation = (overrides: Partial<CoverageExpectation> = {}): CoverageExpectation => ({
  id: "expectation-oil",
  serviceKey: "oil-change",
  name: "Cambio de aceite",
  matchTerms: ["aceite", "oil"],
  intervalKm: 10_000,
  intervalDays: null,
  sourceType: "OWNER_CUSTOM",
  sourceName: "Configuración personalizada del propietario",
  sourceReference: null,
  sourceVerifiedAt: null,
  ...overrides
});

const maintenance = (overrides: Partial<CoverageMaintenanceRecord> = {}): CoverageMaintenanceRecord => ({
  id: "maintenance-1",
  title: "Cambio de aceite y filtro",
  description: null,
  status: "COMPLETED",
  recordSource: "WORKSHOP_RECORDED",
  identityStatus: "ORGANIZATION_IDENTIFIED",
  evidenceStatus: "NONE",
  integrityStatus: "FINALIZED",
  performedAt: at("2025-01-01T00:00:00.000Z"),
  recordedAt: at("2025-01-03T00:00:00.000Z"),
  mileageKm: 80_000,
  workshopName: "Taller Norte",
  organizationType: "WORKSHOP",
  evidenceCount: 0,
  procedureNames: ["Cambio de aceite"],
  isSimulated: false,
  verificationState: null,
  ...overrides
});

const mileage = (overrides: Partial<CoverageMileagePoint> = {}): CoverageMileagePoint => ({
  id: "mileage-1",
  mileageKm: 80_000,
  recordedAt: at("2025-01-01T00:00:00.000Z"),
  recordSource: "WORKSHOP_RECORDED",
  isSimulated: false,
  inconsistencyDetected: false,
  inconsistencyReason: null,
  ...overrides
});

const input = (overrides: Partial<CoverageAnalysisInput> = {}): CoverageAnalysisInput => ({
  vehicle: { id: "vehicle-1", year: 2015, mileageKm: 110_000, createdAt: at("2024-12-01T00:00:00.000Z"), isSimulated: false },
  analysisDate: at("2025-04-01T00:00:00.000Z"),
  maintenanceRecords: [],
  mileagePoints: [],
  otherRecords: [],
  expectations: [],
  studySources: [],
  ...overrides
});

describe("history coverage analysis", () => {
  it("marks an empty history unknown and never describes it as clean", () => {
    const result = calculateHistoryCoverage(input());
    expect(result.status).toBe("UNKNOWN_HISTORY");
    expect(result.historyAvailability.availableFrom).toBeNull();
    expect(result.limitations.join(" ")).toContain("historial es desconocido, no limpio");
    expect(result.missingDocumentation).toHaveLength(0);
  });

  it("reports the first available record for a recently registered vehicle", () => {
    const result = calculateHistoryCoverage(input({ maintenanceRecords: [maintenance({ performedAt: at("2025-03-15T00:00:00.000Z"), recordedAt: at("2025-03-16T00:00:00.000Z") })] }));
    expect(result.historyAvailability.availableFrom).toBe("2025-03-15T00:00:00.000Z");
    expect(result.historyAvailability.message).toContain("períodos anteriores");
  });

  it("does not produce expected services before a first matching service anchors the interval", () => {
    const result = calculateHistoryCoverage(input({ expectations: [expectation()] }));
    expect(result.expectedServices[0].assessment).toBe("UNKNOWN_HISTORY");
    expect(result.missingDocumentation).toHaveLength(0);
  });

  it("finds services expected between two documented interval anchors", () => {
    const records = [
      maintenance({ id: "oil-80", mileageKm: 80_000 }),
      maintenance({ id: "oil-110", mileageKm: 110_000, performedAt: at("2025-03-01T00:00:00.000Z") })
    ];
    const result = calculateHistoryCoverage(input({ maintenanceRecords: records, expectations: [expectation()] }));
    expect(result.missingDocumentation.map((gap) => gap.expectedMileageKm)).toEqual([90_000, 100_000]);
    expect(result.missingDocumentation.every((gap) => gap.limitation.includes("no demuestra"))).toBe(true);
  });

  it("has no gaps when all configured mileage services have matching records", () => {
    const records = [80_000, 90_000, 100_000, 110_000].map((mileageKm, index) => maintenance({ id: `oil-${mileageKm}`, mileageKm, performedAt: at(`2025-0${index + 1}-01T00:00:00.000Z`) }));
    const result = calculateHistoryCoverage(input({ maintenanceRecords: records, expectations: [expectation()] }));
    expect(result.missingDocumentation).toHaveLength(0);
    expect(result.expectedServices[0].matchingRecordCount).toBe(4);
  });

  it("flags a decreasing mileage history as an inconsistency for review", () => {
    const result = calculateHistoryCoverage(input({ mileagePoints: [
      mileage({ id: "odo-a", mileageKm: 80_000, recordedAt: at("2025-01-01T00:00:00.000Z") }),
      mileage({ id: "odo-b", mileageKm: 70_000, recordedAt: at("2025-02-01T00:00:00.000Z") })
    ] }));
    expect(result.inconsistencies.some((item) => item.type === "MILEAGE_DECREASE")).toBe(true);
    expect(result.status).toBe("UNDER_REVIEW");
  });

  it("keeps owner declarations distinct from workshop records and evidence", () => {
    const result = calculateHistoryCoverage(input({ maintenanceRecords: [maintenance({ recordSource: "OWNER_DECLARED", identityStatus: "DECLARED", evidenceStatus: "NONE", evidenceCount: 0 })] }));
    expect(result.documentedServices[0].verificationState).toBe("OWNER_DECLARED");
    expect(result.metrics.workshopIdentifiedRecordCount).toBe(0);
    expect(result.metrics.evidenceBackedRecordCount).toBe(0);
  });

  it("counts identified workshops and evidence separately from integrity", () => {
    const result = calculateHistoryCoverage(input({ maintenanceRecords: [maintenance({ evidenceCount: 1 })] }));
    expect(result.metrics.workshopIdentifiedRecordCount).toBe(1);
    expect(result.metrics.evidenceBackedRecordCount).toBe(1);
    expect(result.documentedServices[0].integrityStatus).toBe("FINALIZED");
    expect(result.limitations.some((item) => item.includes("ninguna certifica"))).toBe(true);
  });

  it("uses performedAt for chronology and preserves recordedAt for historical imports", () => {
    const result = calculateHistoryCoverage(input({ maintenanceRecords: [maintenance({ performedAt: at("2019-01-01T00:00:00.000Z"), recordedAt: at("2025-03-01T00:00:00.000Z") })] }));
    expect(result.metrics.firstKnownRecordAt).toBe("2019-01-01T00:00:00.000Z");
    expect(result.documentedServices[0].recordedAt).toBe("2025-03-01T00:00:00.000Z");
  });

  it("lists only calendar years without Engrain events between known records", () => {
    const result = calculateHistoryCoverage(input({ maintenanceRecords: [
      maintenance({ id: "service-2019", performedAt: at("2019-03-01T00:00:00.000Z") }),
      maintenance({ id: "service-2021", performedAt: at("2021-09-01T00:00:00.000Z") })
    ] }));
    expect(result.metrics.calendarYearsWithoutEngrainEvents).toEqual([2020]);
    expect(result.limitations.join(" ")).toContain("no demuestra");
  });

  it("reports no universal interval when none is configured", () => {
    const result = calculateHistoryCoverage(input({ maintenanceRecords: [maintenance()] }));
    expect(result.expectedServices).toHaveLength(0);
    expect(result.missingDocumentation).toHaveLength(0);
    expect(result.limitations.join(" ")).toContain("Intervalo no disponible");
  });

  it("evaluates a time-based custom plan such as a yearly EV inspection", () => {
    const plan = expectation({ serviceKey: "battery-coolant-check", name: "Revisión refrigerante batería", matchTerms: ["refrigerante bateria"], intervalKm: null, intervalDays: 365 });
    const record = maintenance({ title: "Revisión refrigerante batería", procedureNames: [], performedAt: at("2023-01-01T00:00:00.000Z"), mileageKm: null });
    const result = calculateHistoryCoverage(input({ analysisDate: at("2025-01-01T00:00:00.000Z"), maintenanceRecords: [record], expectations: [plan] }));
    expect(result.missingDocumentation.filter((gap) => gap.intervalBasis === "TIME_INTERVAL")).toHaveLength(2);
  });

  it("does not treat an unverified catalog interval as authoritative", () => {
    const result = calculateHistoryCoverage(input({
      maintenanceRecords: [maintenance()],
      expectations: [expectation({ sourceType: "VERIFIED_CATALOG", sourceVerifiedAt: null })]
    }));
    expect(result.expectedServices).toHaveLength(0);
  });

  it("excludes simulated rows from real coverage and marks the response", () => {
    const result = calculateHistoryCoverage(input({ maintenanceRecords: [maintenance({ isSimulated: true, recordSource: "SIMULATED" })] }));
    expect(result.isSimulated).toBe(true);
    expect(result.metrics.totalRecordCount).toBe(0);
    expect(result.status).toBe("UNKNOWN_HISTORY");
  });

  it("recalculates live results when new source records are added", () => {
    const before = calculateHistoryCoverage(input({ maintenanceRecords: [maintenance({ mileageKm: 80_000 })], expectations: [expectation()] }));
    const after = calculateHistoryCoverage(input({
      vehicle: { id: "vehicle-1", year: 2015, mileageKm: 90_000, createdAt: at("2024-12-01T00:00:00.000Z"), isSimulated: false },
      maintenanceRecords: [maintenance({ id: "oil-80", mileageKm: 80_000 }), maintenance({ id: "oil-90", mileageKm: 90_000 })],
      expectations: [expectation()]
    }));
    expect(before.missingDocumentation.map((gap) => gap.expectedMileageKm)).toContain(90_000);
    expect(after.missingDocumentation.map((gap) => gap.expectedMileageKm)).not.toContain(90_000);
  });

  it("marks a contested service as under review without attributing wrongdoing", () => {
    const result = calculateHistoryCoverage(input({ maintenanceRecords: [maintenance({ verificationState: "DISPUTED" })] }));
    expect(result.documentedServices[0].verificationState).toBe("UNDER_REVIEW");
    expect(result.inconsistencies[0].type).toBe("MAINTENANCE_UNDER_REVIEW");
    expect(result.inconsistencies[0].message).not.toMatch(/fraude|fraudulent/i);
  });
});

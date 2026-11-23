export type CoverageExpectation = {
  id: string;
  serviceKey: string;
  name: string;
  matchTerms: string[];
  intervalKm: number | null;
  intervalDays: number | null;
  sourceType: string;
  sourceName: string;
  sourceReference: string | null;
  sourceVerifiedAt: Date | null;
};

export type CoverageMaintenanceRecord = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  recordSource: string;
  identityStatus: string;
  evidenceStatus: string;
  integrityStatus: string;
  performedAt: Date | null;
  recordedAt: Date;
  mileageKm: number | null;
  workshopName: string | null;
  organizationType: string | null;
  evidenceCount: number;
  procedureNames: string[];
  isSimulated: boolean;
  verificationState: string | null;
};

export type CoverageMileagePoint = {
  id: string;
  mileageKm: number;
  recordedAt: Date;
  recordSource: string;
  isSimulated: boolean;
  inconsistencyDetected: boolean;
  inconsistencyReason: string | null;
};

export type CoverageOtherRecord = {
  id: string;
  type: "DIAGNOSTIC" | "WORK_ORDER" | "INSPECTION";
  occurredAt: Date;
  recordedAt: Date;
  recordSource: string;
  mileageKm?: number | null;
  isSimulated: boolean;
  label: string;
};

export type CoverageStudySource = {
  id: string;
  name: string;
  status: string;
  checkedAt: Date;
  validUntil: Date | null;
  provenance: string;
  isSimulated: boolean;
};

export type CoverageAnalysisInput = {
  vehicle: { id: string; year: number; mileageKm: number; createdAt: Date; isSimulated: boolean };
  analysisDate: Date;
  maintenanceRecords: CoverageMaintenanceRecord[];
  mileagePoints: CoverageMileagePoint[];
  otherRecords: CoverageOtherRecord[];
  expectations: CoverageExpectation[];
  studySources: CoverageStudySource[];
};

export type MissingService = {
  expectationId: string;
  serviceKey: string;
  serviceName: string;
  status: "EXPECTED_WITHOUT_RECORD";
  expectedMileageKm: number | null;
  expectedAt: string | null;
  intervalBasis: "KILOMETER_INTERVAL" | "TIME_INTERVAL";
  sourceType: string;
  sourceName: string;
  sourceReference: string | null;
  lastMatchingRecordId: string;
  explanation: string;
  limitation: string;
};

const normalize = (value: string): string => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLocaleLowerCase("es")
  .replace(/[^a-z0-9]+/g, " ")
  .trim();

const matchesExpectation = (record: CoverageMaintenanceRecord, expectation: CoverageExpectation): boolean => {
  const haystack = normalize([record.title, record.description ?? "", ...record.procedureNames].join(" "));
  const terms = [expectation.name, expectation.serviceKey, ...expectation.matchTerms]
    .map(normalize)
    .filter((term) => term.length >= 3);
  return terms.some((term) => haystack.includes(term));
};

const toleranceKm = (interval: number): number => Math.max(500, Math.floor(interval * 0.1));
const toleranceDays = (interval: number): number => Math.max(1, Math.floor(interval * 0.1));

const stateForRecord = (record: CoverageMaintenanceRecord): string => {
  if (record.isSimulated || record.recordSource === "SIMULATED") return "SIMULATED";
  if (record.verificationState === "DISPUTED" || record.verificationState === "UNDER_REVIEW") return "UNDER_REVIEW";
  if (record.recordSource === "OWNER_DECLARED") return "OWNER_DECLARED";
  if (["CORROBORATED", "INDEPENDENTLY_INSPECTED"].includes(record.verificationState ?? "")) return record.verificationState!;
  if (record.recordSource === "WORKSHOP_RECORDED") return "WORKSHOP_RECORDED";
  if (record.evidenceCount > 0) return "EVIDENCE_BACKED";
  return "DOCUMENTED";
};

const activeExpectation = (expectation: CoverageExpectation): boolean =>
  expectation.sourceType === "OWNER_CUSTOM" || expectation.sourceVerifiedAt !== null;

const missingServicesForExpectation = (
  expectation: CoverageExpectation,
  matching: CoverageMaintenanceRecord[],
  latestMileageKm: number,
  analysisDate: Date
): MissingService[] => {
  const gaps: MissingService[] = [];
  const chronological = [...matching].sort((a, b) =>
    (a.performedAt ?? a.recordedAt).getTime() - (b.performedAt ?? b.recordedAt).getTime()
  );

  // Missing intervals are only inferred between a known service and another
  // recorded service/current odometer. An interval alone never establishes a
  // baseline for the vehicle's earlier life.
  if (expectation.intervalKm && latestMileageKm > 0) {
    const mileageAnchors = chronological.filter((record) => record.mileageKm !== null && record.mileageKm >= 0);
    for (let index = 0; index < mileageAnchors.length; index += 1) {
      const anchor = mileageAnchors[index];
      const next = mileageAnchors[index + 1];
      const anchorMileage = anchor.mileageKm!;
      const upperBound = next?.mileageKm ?? latestMileageKm;
      if (upperBound <= anchorMileage) continue;
      for (let due = anchorMileage + expectation.intervalKm; due <= upperBound; due += expectation.intervalKm) {
        if (next && Math.abs(next.mileageKm! - due) <= toleranceKm(expectation.intervalKm)) continue;
        gaps.push({
          expectationId: expectation.id,
          serviceKey: expectation.serviceKey,
          serviceName: expectation.name,
          status: "EXPECTED_WITHOUT_RECORD",
          expectedMileageKm: due,
          expectedAt: null,
          intervalBasis: "KILOMETER_INTERVAL",
          sourceType: expectation.sourceType,
          sourceName: expectation.sourceName,
          sourceReference: expectation.sourceReference,
          lastMatchingRecordId: anchor.id,
          explanation: `No se encontró un registro coincidente cerca de ${due.toLocaleString("en-US")} km.`,
          limitation: "Es un servicio esperado según el intervalo configurado; no demuestra que el servicio no se haya realizado fuera de Engrain."
        });
      }
    }
  }

  if (expectation.intervalDays) {
    const dateAnchors = chronological;
    for (let index = 0; index < dateAnchors.length; index += 1) {
      const anchor = dateAnchors[index];
      const next = dateAnchors[index + 1];
      const anchorDate = anchor.performedAt ?? anchor.recordedAt;
      const upperBound = next ? (next.performedAt ?? next.recordedAt) : analysisDate;
      const intervalMs = expectation.intervalDays * 86_400_000;
      if (upperBound.getTime() <= anchorDate.getTime()) continue;
      for (let due = new Date(anchorDate.getTime() + intervalMs); due <= upperBound; due = new Date(due.getTime() + intervalMs)) {
        if (next && Math.abs((next.performedAt ?? next.recordedAt).getTime() - due.getTime()) <= toleranceDays(expectation.intervalDays) * 86_400_000) continue;
        gaps.push({
          expectationId: expectation.id,
          serviceKey: expectation.serviceKey,
          serviceName: expectation.name,
          status: "EXPECTED_WITHOUT_RECORD",
          expectedMileageKm: null,
          expectedAt: due.toISOString(),
          intervalBasis: "TIME_INTERVAL",
          sourceType: expectation.sourceType,
          sourceName: expectation.sourceName,
          sourceReference: expectation.sourceReference,
          lastMatchingRecordId: anchor.id,
          explanation: `No se encontró un registro coincidente cerca de ${due.toISOString().slice(0, 10)}.`,
          limitation: "Es un servicio esperado según el intervalo configurado; no demuestra que el servicio no se haya realizado fuera de Engrain."
        });
      }
    }
  }

  return gaps;
};

export const calculateHistoryCoverage = (input: CoverageAnalysisInput) => {
  const realMaintenance = input.maintenanceRecords.filter((record) => !record.isSimulated && record.recordSource !== "SIMULATED");
  const completedMaintenance = realMaintenance.filter((record) => record.status === "COMPLETED");
  const realMileage = input.mileagePoints.filter((record) => !record.isSimulated && record.recordSource !== "SIMULATED");
  const realOther = input.otherRecords.filter((record) => !record.isSimulated && record.recordSource !== "SIMULATED");
  const realStudySources = input.studySources.filter((source) => !source.isSimulated);
  const availableStudySources = realStudySources.filter((source) => source.status === "AVAILABLE" || source.status === "PARTIAL");
  const recordsForCoverage = [
    ...realMaintenance.map((record) => ({ id: record.id, occurredAt: record.performedAt ?? record.recordedAt })),
    ...realMileage.map((record) => ({ id: record.id, occurredAt: record.recordedAt })),
    ...realOther.map((record) => ({ id: record.id, occurredAt: record.occurredAt }))
  ];
  const knownDates = recordsForCoverage.map((record) => record.occurredAt).sort((a, b) => a.getTime() - b.getTime());
  const firstKnownAt = knownDates[0] ?? null;
  const lastKnownAt = knownDates.at(-1) ?? null;
  const latestMileageKm = Math.max(input.vehicle.mileageKm, ...realMileage.map((point) => point.mileageKm), 0);

  const inconsistencies: Array<{ type: string; recordIds: string[]; occurredAt: string | null; message: string }> = [];
  const mileageTimeline = [
    ...realMileage.map((point) => ({ id: point.id, mileageKm: point.mileageKm, at: point.recordedAt, flagged: point.inconsistencyDetected, reason: point.inconsistencyReason })),
    ...realMaintenance.flatMap((record) => record.mileageKm === null ? [] : [{ id: record.id, mileageKm: record.mileageKm!, at: record.performedAt ?? record.recordedAt, flagged: false, reason: null }]),
    ...realOther.flatMap((record) => record.mileageKm == null ? [] : [{ id: record.id, mileageKm: record.mileageKm, at: record.occurredAt, flagged: false, reason: null }])
  ].sort((a, b) => a.at.getTime() - b.at.getTime());
  for (let index = 0; index < mileageTimeline.length; index += 1) {
    const point = mileageTimeline[index];
    if (point.flagged) inconsistencies.push({ type: "RECORDED_MILEAGE_REVIEW", recordIds: [point.id], occurredAt: point.at.toISOString(), message: point.reason ?? "El registro de kilometraje está marcado para revisión." });
    const previous = mileageTimeline[index - 1];
    if (previous && point.mileageKm < previous.mileageKm) {
      inconsistencies.push({ type: "MILEAGE_DECREASE", recordIds: [previous.id, point.id], occurredAt: point.at.toISOString(), message: `El kilometraje registrado disminuye de ${previous.mileageKm} km a ${point.mileageKm} km; requiere revisión de las fuentes.` });
    }
  }

  const duplicateKeys = new Map<string, string>();
  for (const record of realMaintenance) {
    const key = [normalize(record.title), record.performedAt?.toISOString().slice(0, 10) ?? "unknown-date", record.mileageKm ?? "unknown-mileage"].join("|");
    const prior = duplicateKeys.get(key);
    if (prior) inconsistencies.push({ type: "POSSIBLE_DUPLICATE_MAINTENANCE", recordIds: [prior, record.id], occurredAt: record.performedAt?.toISOString() ?? null, message: "Dos registros comparten servicio, fecha y kilometraje; la coincidencia requiere revisión y no implica fraude." });
    else duplicateKeys.set(key, record.id);
    if (record.verificationState === "DISPUTED" || record.verificationState === "UNDER_REVIEW") {
      inconsistencies.push({ type: "MAINTENANCE_UNDER_REVIEW", recordIds: [record.id], occurredAt: record.performedAt?.toISOString() ?? null, message: "Este registro tiene una disputa o revisión abierta." });
    }
  }

  const expectations = input.expectations.filter(activeExpectation);
  const expectedServices = expectations.map((expectation) => {
      const matching = completedMaintenance.filter((record) => matchesExpectation(record, expectation));
    return {
      id: expectation.id,
      serviceKey: expectation.serviceKey,
      name: expectation.name,
      intervalKm: expectation.intervalKm,
      intervalDays: expectation.intervalDays,
      sourceType: expectation.sourceType,
      sourceName: expectation.sourceName,
      sourceReference: expectation.sourceReference,
      sourceVerified: expectation.sourceVerifiedAt !== null,
      matchingRecordCount: matching.length,
      matchingRecordIds: matching.map((record) => record.id),
      assessment: matching.length === 0 ? "UNKNOWN_HISTORY" : "INTERVALS_EVALUATED"
    };
  });
  const missingDocumentation = expectations.flatMap((expectation) => {
    const matching = completedMaintenance.filter((record) => matchesExpectation(record, expectation));
    return missingServicesForExpectation(expectation, matching, latestMileageKm, input.analysisDate);
  });

  const documentedServices = realMaintenance.map((record) => ({
    id: record.id,
    name: record.title,
    occurredAt: record.performedAt?.toISOString() ?? null,
    recordedAt: record.recordedAt.toISOString(),
    mileageKm: record.mileageKm,
    source: record.recordSource,
    authorIdentity: record.identityStatus,
    evidenceStatus: record.evidenceStatus,
    evidenceCount: record.evidenceCount,
    integrityStatus: record.integrityStatus,
    verificationState: stateForRecord(record),
    workshop: record.workshopName,
    isSimulated: false
  }));

  const periodsCovered = new Map<number, number>();
  for (const date of knownDates) periodsCovered.set(date.getUTCFullYear(), (periodsCovered.get(date.getUTCFullYear()) ?? 0) + 1);
  const knownYears = [...periodsCovered.keys()].sort((a, b) => a - b);
  const calendarYearsWithoutEngrainEvents = knownYears.length < 2
    ? []
    : Array.from({ length: Math.max(0, knownYears.at(-1)! - knownYears[0] - 1) }, (_, index) => knownYears[0] + index + 1)
      .filter((year) => !periodsCovered.has(year));
  const totalRecordCount = recordsForCoverage.length;
  const workshopRecordCount = realMaintenance.filter((record) => record.recordSource === "WORKSHOP_RECORDED" && record.organizationType === "WORKSHOP" && record.workshopName).length;
  const evidenceBackedCount = realMaintenance.filter((record) => record.evidenceCount > 0).length;
  const containsSimulatedData = input.vehicle.isSimulated
    || input.maintenanceRecords.some((record) => record.isSimulated || record.recordSource === "SIMULATED")
    || input.mileagePoints.some((record) => record.isSimulated || record.recordSource === "SIMULATED")
    || input.otherRecords.some((record) => record.isSimulated || record.recordSource === "SIMULATED")
    || input.studySources.some((source) => source.isSimulated);
  const status = inconsistencies.length > 0 ? "UNDER_REVIEW" : totalRecordCount === 0 ? "UNKNOWN_HISTORY" : missingDocumentation.length > 0 ? "EXPECTED_WITHOUT_RECORD" : realMaintenance.some((record) => record.recordSource === "OWNER_DECLARED") ? "OWNER_DECLARED" : "DOCUMENTED";

  const dataSources = [
    { type: "MAINTENANCE_RECORD", availableCount: realMaintenance.length, simulatedCount: input.maintenanceRecords.length - realMaintenance.length, firstAt: realMaintenance.map((record) => record.performedAt ?? record.recordedAt).sort((a, b) => a.getTime() - b.getTime())[0]?.toISOString() ?? null, lastAt: realMaintenance.map((record) => record.performedAt ?? record.recordedAt).sort((a, b) => b.getTime() - a.getTime())[0]?.toISOString() ?? null },
    { type: "MILEAGE_LOG", availableCount: realMileage.length, simulatedCount: input.mileagePoints.length - realMileage.length, firstAt: realMileage[0]?.recordedAt.toISOString() ?? null, lastAt: realMileage.at(-1)?.recordedAt.toISOString() ?? null },
    ...(["DIAGNOSTIC", "WORK_ORDER", "INSPECTION"] as const).map((type) => ({ type, availableCount: realOther.filter((record) => record.type === type).length, simulatedCount: input.otherRecords.filter((record) => record.type === type).length - realOther.filter((record) => record.type === type).length })),
    { type: "AUTHORIZED_VEHICLE_STUDY", availableCount: availableStudySources.length, simulatedCount: input.studySources.filter((source) => source.isSimulated).length, latestCheckAt: input.studySources.map((source) => source.checkedAt).sort((a, b) => b.getTime() - a.getTime())[0]?.toISOString() ?? null }
  ];

  const records = [
    ...documentedServices.map((record) => ({ ...record, type: "MAINTENANCE", status: record.verificationState, occurredAt: record.occurredAt ?? record.recordedAt })),
    ...realMileage.map((record) => ({ id: record.id, type: "MILEAGE", status: record.inconsistencyDetected ? "UNDER_REVIEW" : "DOCUMENTED", occurredAt: record.recordedAt.toISOString(), recordedAt: record.recordedAt.toISOString(), mileageKm: record.mileageKm, source: record.recordSource, isSimulated: false })),
    ...realOther.map((record) => ({ id: record.id, type: record.type, status: "DOCUMENTED", occurredAt: record.occurredAt.toISOString(), recordedAt: record.recordedAt.toISOString(), mileageKm: record.mileageKm ?? null, source: record.recordSource, label: record.label, isSimulated: false })),
    ...missingDocumentation.map((gap, index) => ({ id: `gap:${gap.expectationId}:${gap.intervalBasis}:${index}`, type: "EXPECTED_SERVICE", status: gap.status, occurredAt: gap.expectedAt, expectedMileageKm: gap.expectedMileageKm, label: gap.serviceName, source: gap.sourceType, limitation: gap.limitation, isSimulated: false }))
  ].sort((a, b) => String(a.occurredAt ?? "9999").localeCompare(String(b.occurredAt ?? "9999")));

  const limitations = [
    "No encontrar un mantenimiento en Engrain no demuestra que no se haya realizado fuera del sistema.",
    "Los intervalos OWNER_CUSTOM son configuraciones del usuario; no representan una recomendación del fabricante.",
    "Los intervalos de fabricante sólo se aplican cuando la fuente está identificada y revisada.",
    "La cobertura describe datos disponibles en Engrain y no garantiza que el historial del vehículo esté completo.",
    "Integridad, evidencia documental y verificación de identidad son dimensiones distintas; ninguna certifica por sí sola que un procedimiento haya ocurrido."
  ];
  if (totalRecordCount === 0) limitations.unshift("No hay información técnica disponible para evaluar; el historial es desconocido, no limpio.");
  if (expectations.length === 0) limitations.push("Intervalo no disponible: no hay un plan de mantenimiento validado ni personalizado para este vehículo.");
  if (containsSimulatedData) limitations.push("Este resultado incluye una ficha, una fuente o registros simulados y no debe presentarse como un estudio real.");

  return {
    vehicleId: input.vehicle.id,
    analysisDate: input.analysisDate.toISOString(),
    status,
    isSimulated: containsSimulatedData,
    metrics: {
      totalRecordCount,
      workshopIdentifiedRecordCount: workshopRecordCount,
      evidenceBackedRecordCount: evidenceBackedCount,
      expectedServicesWithoutRecordCount: missingDocumentation.length,
      inconsistencyCount: inconsistencies.length,
      firstKnownRecordAt: firstKnownAt?.toISOString() ?? null,
      lastKnownRecordAt: lastKnownAt?.toISOString() ?? null,
      currentMileageKm: latestMileageKm,
      coveredCalendarYears: knownYears.map((year) => ({ year, recordCount: periodsCovered.get(year)! })),
      calendarYearsWithoutEngrainEvents
    },
    historyAvailability: totalRecordCount === 0
      ? { state: "UNKNOWN_HISTORY", availableFrom: null, message: "No hay registros disponibles en Engrain. Esto no demuestra que no existan mantenimientos externos." }
      : { state: "DOCUMENTED_FROM_DATE", availableFrom: firstKnownAt!.toISOString(), message: `La información disponible en Engrain comienza el ${firstKnownAt!.toISOString().slice(0, 10)}; los períodos anteriores no pueden evaluarse con estos datos.` },
    dataSources,
    expectedServices,
    documentedServices,
    missingDocumentation,
    inconsistencies,
    records,
    calculationMethod: "ENGRAIN_HISTORY_COVERAGE_V1",
    limitations
  };
};

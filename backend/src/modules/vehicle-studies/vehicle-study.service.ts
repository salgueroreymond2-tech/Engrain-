import { createHash, randomBytes } from "node:crypto";
import { Prisma, type UserRole, type VehicleStudySectionKey, type VehicleStudySectionStatus } from "../../generated/prisma/client";

import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAudit } from "../../shared/services/audit.service";
import { externalDataService } from "../external-data/external-data.service";
import { normalizePlate } from "../external-data/plate";
import { ragService } from "../rag/rag.service";
import { mayManageVehicle } from "../vehicles/vehicle-access.policy";
import { vehicleService } from "../vehicles/vehicle.service";
import { vehicleHistoryCoverageService } from "../history-coverage/history-coverage.service";
import { detectMileageRegressions, findSourceConflicts } from "./vehicle-study.analysis";

type Actor = { id: string; role: UserRole };
type StudyMode = "MANUAL" | "SIMULATED";
type SectionDraft = {
  key: VehicleStudySectionKey;
  status: VehicleStudySectionStatus;
  source: string;
  checkedAt: Date;
  validUntil?: Date;
  provenance: string;
  result: unknown;
  warnings: unknown[];
  isSimulated: boolean;
  observations: Array<{
    sourceEntityType: string;
    sourceEntityId?: string;
    sourceName: string;
    provenance: string;
    availability: string;
    observedAt?: Date;
    validUntil?: Date;
    result?: unknown;
    evidenceRefs?: unknown[];
    warnings?: unknown[];
    isSimulated: boolean;
  }>;
};

const OFFICIAL_PROVIDERS = ["HACIENDA", "INS", "DEKRA", "COSEVI", "REGISTRO_NACIONAL"] as const;
const ALL_SECTION_KEYS: VehicleStudySectionKey[] = [
  "IDENTIFICATION", "REGISTRY", "TAX", "MARCHAMO", "INFRACTIONS", "INSPECTION", "MAINTENANCE", "REPAIRS", "DIAGNOSTICS", "MILEAGE", "HISTORY_COVERAGE", "INCONSISTENCIES", "ALERTS"
];
const sectionLabels: Record<VehicleStudySectionKey, string> = {
  IDENTIFICATION: "Identificación y ficha técnica",
  REGISTRY: "Registro Nacional y situación registral",
  TAX: "Valor fiscal e información tributaria",
  MARCHAMO: "Marchamo y seguro obligatorio",
  INFRACTIONS: "Infracciones disponibles",
  INSPECTION: "Inspección técnica vehicular",
  MAINTENANCE: "Mantenimientos Engrain",
  REPAIRS: "Órdenes de trabajo y reparaciones documentadas",
  DIAGNOSTICS: "Diagnósticos OBD2",
  MILEAGE: "Historial de kilometraje",
  HISTORY_COVERAGE: "Cobertura y vacíos documentales del historial",
  INCONSISTENCIES: "Revisión de inconsistencias",
  ALERTS: "Alertas para revisión"
};
const sectionSearchAliases: Record<VehicleStudySectionKey, string[]> = {
  IDENTIFICATION: ["ficha tecnica", "marca", "modelo", "ano"],
  REGISTRY: ["registro", "gravamen", "prenda", "anotacion", "propiedad"],
  TAX: ["hacienda", "valor fiscal", "impuesto", "tributario"],
  MARCHAMO: ["marchamo", "seguro", "pago"],
  INFRACTIONS: ["multas", "boletas", "infracciones", "cosevi"],
  INSPECTION: ["dekra", "riteve", "inspeccion tecnica", "defectos"],
  MAINTENANCE: ["mantenimiento", "aceite", "servicio"],
  REPAIRS: ["reparacion", "orden de trabajo", "taller"],
  DIAGNOSTICS: ["obd2", "diagnostico", "dtc", "codigo de falla"],
  MILEAGE: ["kilometraje", "odometro", "km"],
  HISTORY_COVERAGE: ["cobertura del historial", "servicios esperados", "documentacion faltante", "periodos desconocidos"],
  INCONSISTENCIES: ["inconsistencia", "diferencia", "revision"],
  ALERTS: ["alerta", "advertencia", "comprar"]
};
const privateKeyPattern = /(owner|email|phone|address|person|contact|identity|full.?name|vin|plate|description|notes?|comments?|storage.?key|uploaded.?by|created.?by|password|token|session)/i;

const jsonValue = (value: unknown): Prisma.InputJsonValue => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
const asObject = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const sha256 = (value: string): string => createHash("sha256").update(value).digest("hex");
const compactPlate = (value: string): string => value.replace(/[^A-Z0-9]/g, "");
const day = 86_400_000;

const sectionForRecord = (record: { recordType: string; provider: { code: string }; data: Prisma.JsonValue | null }): VehicleStudySectionKey | undefined => {
  const data = asObject(record.data);
  const institution = typeof data.institution === "string" ? data.institution : record.provider.code;
  if (record.recordType === "VEHICLE_PROFILE") return "IDENTIFICATION";
  if (record.recordType === "TAX" || institution === "HACIENDA" || institution === "SIMULATED_HACIENDA") return "TAX";
  if (record.recordType === "INSURANCE" || institution === "INS" || institution === "SIMULATED_INS") return "MARCHAMO";
  if (record.recordType === "INSPECTION" || institution === "DEKRA" || institution === "SIMULATED_DEKRA") return "INSPECTION";
  if (record.recordType === "TRAFFIC" || institution === "COSEVI" || institution === "SIMULATED_COSEVI") return "INFRACTIONS";
  if (["REGISTRY", "LEGAL"].includes(record.recordType) || institution === "REGISTRO_NACIONAL" || institution === "SIMULATED_REGISTRO_NACIONAL") return "REGISTRY";
  if (record.recordType === "DOCUMENT") {
    if (["HACIENDA"].includes(institution)) return "TAX";
    if (["INS"].includes(institution)) return "MARCHAMO";
    if (["DEKRA"].includes(institution)) return "INSPECTION";
    if (["COSEVI"].includes(institution)) return "INFRACTIONS";
    if (["REGISTRO_NACIONAL"].includes(institution)) return "REGISTRY";
  }
  return undefined;
};

const externalAvailability = (record: { status: string; method: string; recordType: string; isSimulated: boolean }): string => {
  if (record.isSimulated) return "SIMULATED";
  if (record.method === "MANUAL_DOCUMENT") return "DOCUMENT_METADATA_AVAILABLE";
  return record.status;
};

const statusForObservations = (observations: SectionDraft["observations"], hasSource: boolean): VehicleStudySectionStatus => {
  const factual = observations.filter((item) => !item.isSimulated && ["COMPLETED", "DOCUMENT_METADATA_AVAILABLE"].includes(item.availability));
  const simulated = observations.filter((item) => item.isSimulated);
  const manual = observations.filter((item) => item.availability === "MANUAL_REQUIRED");
  const failures = observations.filter((item) => item.availability === "FAILED");
  if (factual.length && (manual.length || failures.length)) return "PARTIAL";
  if (factual.length) return "AVAILABLE";
  if (simulated.length && !factual.length) return "SIMULATED_ONLY";
  if (manual.length) return "MANUAL_REQUIRED";
  if (failures.length || (hasSource && observations.length === 0)) return "SOURCE_UNAVAILABLE";
  return "NO_ENGRAIN_DATA";
};

const evidenceRef = (evidence: { id: string; type: string; fileName?: string; mimeType?: string; sizeBytes?: number; sha256: string; createdAt: Date }) => ({
  id: evidence.id, type: evidence.type, fileName: evidence.fileName, mimeType: evidence.mimeType, sizeBytes: evidence.sizeBytes, sha256: evidence.sha256, createdAt: evidence.createdAt
});

const makeLocalSection = (args: {
  key: VehicleStudySectionKey;
  observations: SectionDraft["observations"];
  result: unknown;
  warnings: unknown[];
  hasHistory: boolean;
  checkedAt: Date;
  source: string;
}): SectionDraft => ({
  key: args.key,
  status: args.hasHistory ? (args.observations.some((item) => item.isSimulated) && args.observations.every((item) => item.isSimulated) ? "SIMULATED_ONLY" : "AVAILABLE") : "NO_ENGRAIN_DATA",
  source: args.source,
  checkedAt: args.checkedAt,
  provenance: args.observations.length > 1 ? "MULTIPLE_ENGRAIN_RECORDS" : args.observations[0]?.provenance ?? "ENGRAIN_HISTORY",
  result: args.result,
  warnings: args.warnings,
  isSimulated: args.observations.some((item) => item.isSimulated),
  observations: args.observations
});

const scrubPublicData = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(scrubPublicData);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value as Record<string, unknown>)
    .filter(([key]) => !privateKeyPattern.test(key) && !["fileName", "originalFileName", "sourceReference", "ipAddress"].includes(key))
    .map(([key, item]) => [key, scrubPublicData(item)]));
};

const publicEvidenceRefs = (value: Prisma.JsonValue | null) => Array.isArray(value)
  ? value.map((reference) => ({ ...(scrubPublicData(reference) as Record<string, unknown>), contentAvailable: false }))
  : [];

const mask = (value: string, visible = 3): string => value.length <= visible ? "*".repeat(value.length) : `${value.slice(0, visible)}${"*".repeat(Math.min(value.length - visible, 10))}${value.slice(-2)}`;

const currentSections = <T extends { key: VehicleStudySectionKey; version: number }>(sections: T[]): T[] => {
  const latest = new Map<VehicleStudySectionKey, T>();
  for (const section of sections) {
    if (!latest.has(section.key) || latest.get(section.key)!.version < section.version) latest.set(section.key, section);
  }
  return [...latest.values()].sort((left, right) => ALL_SECTION_KEYS.indexOf(left.key) - ALL_SECTION_KEYS.indexOf(right.key));
};

export class VehicleStudyService {
  private async vehicleForPlate(plateInput: { category?: string; code?: string; number: string }, actor: Actor) {
    const plate = normalizePlate(plateInput);
    const normalized = compactPlate(plate.normalized);
    const rows = await prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT "id" FROM "vehicles"
      WHERE regexp_replace(upper(coalesce("plate", '')), '[^A-Z0-9]', '', 'g') = ${normalized}
        AND "status" <> 'ARCHIVED'
      LIMIT 20
    `);
    const authorized: Array<{ id: string; access: Awaited<ReturnType<typeof vehicleService.accessFor>> }> = [];
    for (const row of rows) {
      try {
        const access = await vehicleService.accessFor(row.id, actor);
        if (mayManageVehicle(access)) authorized.push({ id: row.id, access });
      } catch {
        // Deliberately do not distinguish an unknown plate from a vehicle the caller cannot see.
      }
    }
    if (authorized.length === 0) throw new AppError(404, "VEHICLE_NOT_FOUND", "No authorized vehicle matches this plate.");
    if (authorized.length > 1) throw new AppError(409, "PLATE_MATCH_AMBIGUOUS", "More than one authorized vehicle matches this plate; review the registered plate before continuing.");
    const vehicle = await prisma.vehicle.findUnique({
      where: { id: authorized[0].id },
      select: {
        id: true, vin: true, plate: true, make: true, model: true, year: true, mileageKm: true, dataSource: true, status: true, createdAt: true,
        catalogMatchStatus: true, catalogLinkedAt: true, isSimulated: true
      }
    });
    if (!vehicle || !vehicle.plate) throw new AppError(404, "VEHICLE_NOT_FOUND", "No authorized vehicle matches this plate.");
    return { vehicle, plate };
  }

  private async requireStudy(studyId: string, actor: Actor) {
    const study = await prisma.vehicleStudy.findUnique({
      where: { id: studyId },
      include: {
        vehicle: { select: { id: true, vin: true, plate: true, make: true, model: true, year: true, mileageKm: true, createdAt: true, catalogMatchStatus: true } },
        sections: { include: { observations: { orderBy: { observedAt: "desc" } } }, orderBy: [{ key: "asc" }, { version: "desc" }] }
      }
    });
    if (!study) throw new AppError(404, "VEHICLE_STUDY_NOT_FOUND", "The requested vehicle study is not available.");
    const access = await vehicleService.accessFor(study.vehicleId, actor);
    if (!mayManageVehicle(access)) throw new AppError(404, "VEHICLE_STUDY_NOT_FOUND", "The requested vehicle study is not available.");
    return study;
  }

  private async collectSections(vehicleId: string, mode: StudyMode, plate: string, actor: Actor): Promise<SectionDraft[]> {
    const checkedAt = new Date();
    const [vehicle, externalRecords, maintenance, workOrders, diagnostics, mileageLogs] = await Promise.all([
      prisma.vehicle.findUnique({ where: { id: vehicleId }, select: { id: true, vin: true, plate: true, make: true, model: true, year: true, mileageKm: true, dataSource: true, createdAt: true, catalogMatchStatus: true, isSimulated: true } }),
      prisma.vehicleExternalRecord.findMany({ where: { vehicleId }, include: { provider: { select: { code: true, name: true } } }, orderBy: { retrievedAt: "asc" }, take: 500 }),
      prisma.maintenanceRecord.findMany({ where: { vehicleId }, include: { workshop: { select: { name: true } }, procedures: { select: { name: true, description: true, completedAt: true } }, parts: { select: { name: true, partNumber: true, quantity: true } }, evidences: { select: { id: true, type: true, fileName: true, mimeType: true, sizeBytes: true, sha256: true, createdAt: true } } }, orderBy: [{ performedAt: "asc" }, { createdAt: "asc" }], take: 500 }),
      prisma.workOrder.findMany({ where: { vehicleId }, select: { id: true, reference: true, title: true, description: true, status: true, openedAt: true, closedAt: true }, orderBy: { openedAt: "asc" }, take: 500 }),
      prisma.diagnosticScan.findMany({ where: { vehicleId }, include: { troubleCodes: { select: { code: true, status: true, severity: true, description: true } }, measurements: { select: { metric: true, label: true, rawValue: true, normalizedValue: true, unit: true, capturedAt: true, recordSource: true } }, evidences: { select: { id: true, type: true, fileName: true, mimeType: true, sizeBytes: true, sha256: true, createdAt: true } } }, orderBy: { scannedAt: "asc" }, take: 500 }),
      prisma.vehicleMileageLog.findMany({ where: { vehicleId }, orderBy: { recordedAt: "asc" }, take: 500 })
    ]);
    if (!vehicle) throw new AppError(404, "VEHICLE_NOT_FOUND", "The requested vehicle is not available.");

    const isDemoMode = mode === "SIMULATED";
    const allowedExternal = externalRecords.filter((record) => isDemoMode || !record.isSimulated);
    const externalByKey = new Map<VehicleStudySectionKey, SectionDraft["observations"]>();
    for (const record of allowedExternal) {
      const key = sectionForRecord(record);
      if (!key) continue;
      const institution = asObject(record.data).institution;
      const sourceName = typeof institution === "string" && String(institution).startsWith("SIMULATED_") ? `${record.provider.name} (SIMULATED)` : record.provider.name;
      const observation = {
        sourceEntityType: "VehicleExternalRecord",
        sourceEntityId: record.id,
        sourceName,
        provenance: record.method,
        availability: externalAvailability(record),
        observedAt: record.retrievedAt,
        validUntil: record.validUntil ?? undefined,
        result: record.data ?? undefined,
        evidenceRefs: record.method === "MANUAL_DOCUMENT" ? [{ id: record.id, type: record.evidenceType ?? "DOCUMENT", sha256: asObject(record.data).sha256, contentAvailable: Boolean(record.storageKey) }] : undefined,
        warnings: record.isSimulated ? ["Este dato fue generado por el proveedor de demostración; no es una respuesta institucional real."] : record.method === "MANUAL_DOCUMENT" ? ["El archivo existe en almacenamiento privado; este estudio conserva metadatos y hash, no evalúa por sí solo su contenido."] : undefined,
        isSimulated: record.isSimulated
      };
      externalByKey.set(key, [...(externalByKey.get(key) ?? []), observation]);
    }

    const externalKeys: VehicleStudySectionKey[] = ["REGISTRY", "TAX", "MARCHAMO", "INFRACTIONS", "INSPECTION"];
    const externalSections: SectionDraft[] = externalKeys.map((key) => {
      const observations = externalByKey.get(key) ?? [];
      const conflicts = findSourceConflicts(observations, key === "REGISTRY" ? ["vin", "registryStatus", "legalStatus", "encumbrances"] : key === "TAX" ? ["fiscalValue", "propertyTax", "taxPeriod"] : key === "MARCHAMO" ? ["marchamoStatus", "paymentStatus", "period"] : key === "INFRACTIONS" ? ["infractionCount", "outstandingAmount"] : ["result", "expiresAt"]);
      const status = statusForObservations(observations, true);
      const warnings: unknown[] = ["La falta de información no significa que no existan multas, gravámenes, defectos o pagos pendientes."];
      if (key === "REGISTRY") warnings.push("La información registral puede revelar datos personales; la vista compartida aplica minimización y el resultado debe verificarse en la fuente oficial.");
      if (conflicts.length) warnings.push("Hay versiones de distintas fuentes que discrepan; se conservan y requieren revisión.");
      if (observations.some((item) => item.isSimulated)) warnings.push("Incluye información simulada y no puede presentarse como consulta real.");
      const validityDates = observations.flatMap((item) => item.validUntil ? [item.validUntil] : []);
      return { key, status, source: "ADAPTADORES_INSTITUCIONALES_Y_DOCUMENTOS_AUTORIZADOS", checkedAt, validUntil: validityDates.length ? new Date(Math.min(...validityDates.map((date) => date.getTime()))) : undefined, provenance: observations.length > 1 ? "MULTIPLE_SOURCES" : observations[0]?.provenance ?? "MANUAL_PORTAL", result: { observations: observations.map((item) => ({ sourceEntityId: item.sourceEntityId, sourceName: item.sourceName, availability: item.availability, observedAt: item.observedAt, validUntil: item.validUntil, result: item.result, isSimulated: item.isSimulated })), conflicts }, warnings, isSimulated: observations.some((item) => item.isSimulated), observations };
    });

    const identification = makeLocalSection({
      key: "IDENTIFICATION", source: "ENGRAIN_VEHICLE_REGISTRATION", checkedAt, hasHistory: true,
      observations: [{ sourceEntityType: "Vehicle", sourceEntityId: vehicle.id, sourceName: "Ficha registrada en Engrain", provenance: vehicle.dataSource, availability: "COMPLETED", observedAt: vehicle.createdAt, result: { vin: vehicle.vin, plate, make: vehicle.make, model: vehicle.model, year: vehicle.year, mileageKm: vehicle.mileageKm, catalogMatchStatus: vehicle.catalogMatchStatus }, isSimulated: vehicle.isSimulated }],
      result: { vin: vehicle.vin, plate, make: vehicle.make, model: vehicle.model, year: vehicle.year, mileageKm: vehicle.mileageKm, catalogMatchStatus: vehicle.catalogMatchStatus },
      warnings: ["La identificación procede del registro Engrain y no equivale a una certificación del Registro Nacional.", ...(vehicle.isSimulated ? ["La ficha del vehículo proviene de datos ficticios de demostración."] : [])]
    });

    const realMaintenance = maintenance.filter((record) => isDemoMode || record.recordSource !== "SIMULATED");
    const maintenanceObservations = realMaintenance.map((record) => ({
      sourceEntityType: "MaintenanceRecord", sourceEntityId: record.id, sourceName: record.workshop?.name ?? "Historial Engrain", provenance: record.recordSource,
      availability: record.integrityStatus === "FINALIZED" ? "FINALIZED" : record.status,
      observedAt: record.performedAt ?? record.createdAt,
      result: { title: record.title, description: record.description, status: record.status, performedAt: record.performedAt, mileageKm: record.mileageKm, recordSource: record.recordSource, identityStatus: record.identityStatus, evidenceStatus: record.evidenceStatus, integrityStatus: record.integrityStatus, contentHash: record.contentHash, finalizedHash: record.finalizedHash, workshop: record.workshop?.name ?? null, procedures: record.procedures, parts: record.parts },
      evidenceRefs: record.evidences.map(evidenceRef), warnings: ["Integridad del registro y hashes no prueban por sí solos que el procedimiento haya ocurrido."], isSimulated: record.recordSource === "SIMULATED"
    }));
    const workOrderObservations = workOrders.map((order) => ({ sourceEntityType: "WorkOrder", sourceEntityId: order.id, sourceName: "Órdenes de trabajo Engrain", provenance: "WORKSHOP_RECORDED", availability: order.status, observedAt: order.closedAt ?? order.openedAt, result: order, warnings: ["Una orden documenta un proceso; no certifica por sí sola que una reparación se haya ejecutado."], isSimulated: false }));
    const realDiagnostics = diagnostics.filter((scan) => isDemoMode || !scan.isSimulated);
    const diagnosticObservations = realDiagnostics.map((scan) => ({ sourceEntityType: "DiagnosticScan", sourceEntityId: scan.id, sourceName: scan.isSimulated ? "Diagnóstico Engrain (SIMULATED)" : "Engrain Connect / diagnóstico registrado", provenance: scan.recordSource, availability: scan.status, observedAt: scan.scannedAt, result: { status: scan.status, scannedAt: scan.scannedAt, mileageKm: scan.mileageKm, providerKey: scan.providerKey, physicalConnectionVerified: scan.physicalConnectionVerified, troubleCodes: scan.troubleCodes, measurements: scan.measurements }, evidenceRefs: scan.evidences.map(evidenceRef), warnings: scan.isSimulated ? ["Lectura generada para demostración; no procede de un dispositivo físico."] : ["Un diagnóstico describe las lecturas disponibles en ese momento y no certifica el estado mecánico actual."], isSimulated: scan.isSimulated }));
    const realMileage = mileageLogs.filter((log) => isDemoMode || log.recordSource !== "SIMULATED");
    const mileageObservations = realMileage.map((log) => ({ sourceEntityType: "VehicleMileageLog", sourceEntityId: log.id, sourceName: "Historial de kilometraje Engrain", provenance: log.recordSource, availability: log.inconsistencyDetected ? "REVIEW_REQUIRED" : "RECORDED", observedAt: log.recordedAt, result: { mileageKm: log.mileageKm, recordSource: log.recordSource, identityStatus: log.identityStatus, evidenceStatus: log.evidenceStatus, inconsistencyDetected: log.inconsistencyDetected, inconsistencyReason: log.inconsistencyReason }, warnings: log.inconsistencyDetected ? [log.inconsistencyReason ?? "Lectura que requiere revisión."] : undefined, isSimulated: log.recordSource === "SIMULATED" }));
    const points = [
      ...realMileage.map((log) => ({ id: log.id, mileageKm: log.mileageKm, recordedAt: log.recordedAt, source: log.recordSource })),
      ...realMaintenance.flatMap((record) => record.mileageKm === null ? [] : [{ id: record.id, mileageKm: record.mileageKm, recordedAt: record.performedAt ?? record.createdAt, source: record.recordSource }]),
      ...realDiagnostics.flatMap((scan) => scan.mileageKm === null ? [] : [{ id: scan.id, mileageKm: scan.mileageKm, recordedAt: scan.scannedAt, source: scan.recordSource }])
    ];
    const mileageAnalysis = detectMileageRegressions(points);
    points.splice(0, points.length, ...mileageAnalysis.points);
    const detectedInconsistencies = mileageAnalysis.detected;
    const declaredInconsistencies = realMileage.filter((log) => log.inconsistencyDetected).map((log) => ({ type: "RECORDED_MILEAGE_FLAG", sourceEntityId: log.id, message: log.inconsistencyReason ?? "Registro marcado para revisión." }));
    const allInconsistencies = [...declaredInconsistencies, ...detectedInconsistencies];
    const simulationExcluded = mode === "MANUAL" ? (externalRecords.filter((record) => record.isSimulated).length + maintenance.filter((record) => record.recordSource === "SIMULATED").length + diagnostics.filter((scan) => scan.isSimulated).length + mileageLogs.filter((log) => log.recordSource === "SIMULATED").length) : 0;
    const simWarning = simulationExcluded ? [`Se excluyeron ${simulationExcluded} registros simulados del estudio real.`] : [];

    const maintenanceSection = makeLocalSection({ key: "MAINTENANCE", source: "ENGRAIN_MAINTENANCE_RECORDS", checkedAt, observations: maintenanceObservations, result: { records: maintenanceObservations.map((item) => item.result), count: maintenanceObservations.length }, warnings: ["El historial incluye sólo registros Engrain disponibles; la ausencia de registros no significa que el vehículo no haya recibido mantenimiento.", ...simWarning], hasHistory: maintenanceObservations.length > 0 });
    const repairsSection = makeLocalSection({ key: "REPAIRS", source: "ENGRAIN_WORK_ORDERS", checkedAt, observations: workOrderObservations, result: { records: workOrderObservations.map((item) => item.result), count: workOrderObservations.length }, warnings: ["Las órdenes de trabajo no certifican por sí solas la ejecución de una reparación."], hasHistory: workOrderObservations.length > 0 });
    const diagnosticsSection = makeLocalSection({ key: "DIAGNOSTICS", source: "ENGRAIN_DIAGNOSTIC_SCANS", checkedAt, observations: diagnosticObservations, result: { scans: diagnosticObservations.map((item) => item.result), count: diagnosticObservations.length }, warnings: ["Se muestran lecturas registradas; no es una certificación del estado actual ni sustituye una inspección.", ...simWarning], hasHistory: diagnosticObservations.length > 0 });
    const mileageSection = makeLocalSection({ key: "MILEAGE", source: "ENGRAIN_MILEAGE_HISTORY", checkedAt, observations: mileageObservations, result: { readings: points, count: points.length }, warnings: ["El kilometraje inicial de la ficha proviene de la declaración almacenada en Engrain; no equivale a una lectura verificada de odómetro."], hasHistory: points.length > 0 });
    const historyCoverage = await vehicleHistoryCoverageService.analyze(vehicleId, actor);
    const historyCoverageObservations: SectionDraft["observations"] = [
      ...historyCoverage.documentedServices.map((record) => ({
        sourceEntityType: "MaintenanceRecord",
        sourceEntityId: record.id,
        sourceName: record.name,
        provenance: record.source,
        availability: record.verificationState,
        observedAt: record.occurredAt ? new Date(record.occurredAt) : undefined,
        result: { verificationState: record.verificationState, evidenceCount: record.evidenceCount, mileageKm: record.mileageKm, recordSource: record.source },
        isSimulated: false
      })),
      ...historyCoverage.expectedServices.map((service) => ({
        sourceEntityType: "MaintenanceExpectation",
        sourceEntityId: service.id,
        sourceName: service.name,
        provenance: service.sourceType,
        availability: service.assessment,
        observedAt: checkedAt,
        result: service,
        warnings: service.sourceVerified ? undefined : ["Intervalo personalizado del propietario; no es una recomendación oficial del fabricante."],
        isSimulated: historyCoverage.isSimulated
      })),
      ...historyCoverage.missingDocumentation.map((gap) => ({
        sourceEntityType: "MaintenanceExpectation",
        sourceEntityId: gap.expectationId,
        sourceName: gap.serviceName,
        provenance: gap.sourceType,
        availability: gap.status,
        observedAt: gap.expectedAt ? new Date(gap.expectedAt) : checkedAt,
        result: gap,
        warnings: [gap.limitation],
        isSimulated: historyCoverage.isSimulated
      }))
    ];
    if (historyCoverageObservations.length === 0) historyCoverageObservations.push({
      sourceEntityType: "HistoryCoverageQuery",
      sourceEntityId: vehicleId,
      sourceName: "Consulta de cobertura del historial Engrain",
      provenance: "ENGRAIN_RECORDS_ONLY",
      availability: "UNKNOWN_HISTORY",
      observedAt: checkedAt,
      result: historyCoverage.historyAvailability,
      warnings: ["No hay información suficiente para evaluar el historial previo."],
      isSimulated: historyCoverage.isSimulated
    });
    const historyCoverageSection = makeLocalSection({
      key: "HISTORY_COVERAGE",
      source: historyCoverage.calculationMethod,
      checkedAt,
      observations: historyCoverageObservations,
      result: {
        status: historyCoverage.status,
        isSimulated: historyCoverage.isSimulated,
        metrics: historyCoverage.metrics,
        historyAvailability: historyCoverage.historyAvailability,
        dataSources: historyCoverage.dataSources,
        expectedServices: historyCoverage.expectedServices,
        documentedServices: historyCoverage.documentedServices,
        missingDocumentation: historyCoverage.missingDocumentation,
        inconsistencies: historyCoverage.inconsistencies,
        calculationMethod: historyCoverage.calculationMethod,
        limitations: historyCoverage.limitations
      },
      warnings: historyCoverage.limitations,
      hasHistory: historyCoverage.metrics.totalRecordCount > 0 || historyCoverage.expectedServices.length > 0
    });
    const inconsistencySection = makeLocalSection({ key: "INCONSISTENCIES", source: "DETERMINISTIC_CROSS_SOURCE_CHECKS", checkedAt, observations: [...mileageObservations, ...maintenanceObservations, ...diagnosticObservations], result: { evaluatedReadings: points.length, detected: allInconsistencies, requiresHumanReview: allInconsistencies.length > 0 }, warnings: ["Las diferencias de kilometraje se presentan de forma neutral y no atribuyen fraude o culpabilidad.", "La evaluación sólo cubre lecturas documentadas disponibles en Engrain."], hasHistory: points.length >= 2 });
    const conflicts = externalSections.flatMap((section) => (asObject(section.result).conflicts as unknown[] | undefined ?? []).map((conflict) => ({ section: section.key, conflict })));
    const alerts = [
      ...allInconsistencies.map((item) => ({ type: item.type, severity: "REVIEW", message: item.message, evidenceId: "sourceEntityId" in item ? item.sourceEntityId : undefined })),
      ...conflicts.map((item) => ({ type: "SOURCE_DISCREPANCY", severity: "REVIEW", message: `Fuentes distintas discrepan en ${item.section}; consulte las versiones conservadas.` }))
    ];
    const alertSection = makeLocalSection({ key: "ALERTS", source: "DETERMINISTIC_STUDY_ALERTS", checkedAt, observations: [], result: { alerts, evaluationScope: "Available documented data only; no conclusion about unavailable fines, liens, accidents or defects." }, warnings: ["La ausencia de alertas no demuestra que el vehículo esté libre de multas, gravámenes, accidentes o defectos."], hasHistory: true });
    return [identification, ...externalSections, maintenanceSection, repairsSection, diagnosticsSection, mileageSection, historyCoverageSection, inconsistencySection, alertSection];
  }

  private async saveSections(studyId: string, drafts: SectionDraft[], versions?: Map<VehicleStudySectionKey, number>) {
    for (const draft of drafts) {
      const currentVersion = versions?.get(draft.key) ?? 0;
      const section = await prisma.vehicleStudySection.create({
        data: {
          studyId, key: draft.key, version: currentVersion + 1, status: draft.status, source: draft.source, checkedAt: draft.checkedAt,
          validUntil: draft.validUntil, provenance: draft.provenance, result: jsonValue(draft.result), warnings: jsonValue(draft.warnings), isSimulated: draft.isSimulated
        }
      });
      if (draft.observations.length) {
        await prisma.vehicleStudySource.createMany({
          data: draft.observations.map((item) => ({
            sectionId: section.id, sourceEntityType: item.sourceEntityType, sourceEntityId: item.sourceEntityId, sourceName: item.sourceName,
            provenance: item.provenance, availability: item.availability, observedAt: item.observedAt, validUntil: item.validUntil,
            result: item.result === undefined ? undefined : jsonValue(item.result), evidenceRefs: item.evidenceRefs === undefined ? undefined : jsonValue(item.evidenceRefs),
            warnings: item.warnings === undefined ? undefined : jsonValue(item.warnings), isSimulated: item.isSimulated
          }))
        });
      }
    }
  }

  private async updateStudyStatus(studyId: string, simulated: boolean) {
    const latest = await prisma.vehicleStudySection.findMany({ where: { studyId }, orderBy: { version: "desc" } });
    const newestByKey = currentSections(latest);
    const complete = newestByKey.length === ALL_SECTION_KEYS.length && newestByKey.every((section) => section.status === "AVAILABLE");
    const status = complete ? "COMPLETE" : "PARTIAL";
    await prisma.vehicleStudy.update({ where: { id: studyId }, data: { status, isSimulated: simulated || newestByKey.some((section) => section.isSimulated), completedAt: new Date() } });
  }

  async create(actor: Actor, input: { plate: { category?: string; code?: string; number: string }; mode: StudyMode }, requestId?: string) {
    if (input.mode === "SIMULATED" && actor.role !== "SUPER_ADMIN") throw new AppError(403, "FORBIDDEN", "Only a super administrator can create a simulated study.");
    const { vehicle, plate } = await this.vehicleForPlate(input.plate, actor);
    const studyIsSimulated = input.mode === "SIMULATED" || vehicle.isSimulated;
    const study = await prisma.vehicleStudy.create({ data: { vehicleId: vehicle.id, requestedByUserId: actor.id, plateHash: sha256(plate.normalized), mode: input.mode, status: "IN_PROGRESS", isSimulated: studyIsSimulated } });
    try {
      await externalDataService.queryVehicle(vehicle.id, actor, { mode: input.mode, providers: input.mode === "SIMULATED" ? ["MOCK"] : [...OFFICIAL_PROVIDERS] }, requestId);
      const sections = await this.collectSections(vehicle.id, input.mode, plate.normalized, actor);
      await this.saveSections(study.id, sections);
      await this.updateStudyStatus(study.id, studyIsSimulated);
      await writeAudit({ actorUserId: actor.id, vehicleId: vehicle.id, action: "CREATE", entityType: "VehicleStudy", entityId: study.id, requestId, metadata: { mode: input.mode, plateHash: study.plateHash, sectionCount: sections.length, isSimulated: studyIsSimulated } });
      return this.get(study.id, actor);
    } catch (error) {
      await prisma.vehicleStudy.update({ where: { id: study.id }, data: { status: "FAILED", completedAt: new Date() } }).catch(() => undefined);
      throw error;
    }
  }

  async get(studyId: string, actor: Actor) {
    const study = await this.requireStudy(studyId, actor);
    await writeAudit({ actorUserId: actor.id, vehicleId: study.vehicleId, action: "VEHICLE_STUDY_VIEWED", entityType: "VehicleStudy", entityId: study.id });
    return { ...study, sections: currentSections(study.sections) };
  }

  async progress(studyId: string, actor: Actor) {
    const study = await this.requireStudy(studyId, actor);
    await writeAudit({ actorUserId: actor.id, vehicleId: study.vehicleId, action: "VEHICLE_STUDY_VIEWED", entityType: "VehicleStudy", entityId: study.id, metadata: { view: "PROGRESS" } });
    const sections = currentSections(study.sections);
    return { studyId, mode: study.mode, status: study.status, isSimulated: study.isSimulated, checkedAt: study.completedAt ?? study.updatedAt, sections: sections.map(({ key, status, source, checkedAt, validUntil, isSimulated, observations }) => ({ key, label: sectionLabels[key], status, source, checkedAt, validUntil, isSimulated, sourceCount: observations.length })), coverage: { sectionCount: sections.length, available: sections.filter((section) => section.status === "AVAILABLE").length, partial: sections.filter((section) => section.status === "PARTIAL").length, manualRequired: sections.filter((section) => section.status === "MANUAL_REQUIRED").length, noEngrainData: sections.filter((section) => section.status === "NO_ENGRAIN_DATA").length, sourceUnavailable: sections.filter((section) => section.status === "SOURCE_UNAVAILABLE").length } };
  }

  async sources(studyId: string, actor: Actor) {
    const study = await this.requireStudy(studyId, actor);
    await writeAudit({ actorUserId: actor.id, vehicleId: study.vehicleId, action: "VEHICLE_STUDY_SOURCES_VIEWED", entityType: "VehicleStudy", entityId: study.id });
    return currentSections(study.sections).map((section) => ({ key: section.key, status: section.status, sources: section.observations }));
  }

  async refresh(studyId: string, key: VehicleStudySectionKey, actor: Actor, requestId?: string) {
    const study = await this.requireStudy(studyId, actor);
    const mode: StudyMode = study.mode;
    if (mode === "SIMULATED" && actor.role !== "SUPER_ADMIN") throw new AppError(403, "FORBIDDEN", "Only a super administrator can refresh simulated studies.");
    if (["REGISTRY", "TAX", "MARCHAMO", "INFRACTIONS", "INSPECTION"].includes(key)) {
      await externalDataService.queryVehicle(study.vehicleId, actor, { mode, providers: mode === "SIMULATED" ? ["MOCK"] : [...OFFICIAL_PROVIDERS] }, requestId);
    }
    const drafts = await this.collectSections(study.vehicleId, mode, normalizePlate({ number: study.vehicle.plate ?? "" }).normalized, actor);
    const draft = drafts.find((item) => item.key === key);
    if (!draft) throw new AppError(422, "INVALID_STUDY_SECTION", "The requested section cannot be refreshed.");
    const latestVersion = Math.max(0, ...study.sections.filter((section) => section.key === key).map((section) => section.version));
    await this.saveSections(study.id, [draft], new Map([[key, latestVersion]]));
    await this.updateStudyStatus(study.id, study.isSimulated);
    await writeAudit({ actorUserId: actor.id, vehicleId: study.vehicleId, action: "UPDATE", entityType: "VehicleStudySection", entityId: `${study.id}:${key}:${latestVersion + 1}`, requestId, metadata: { studyId, sectionKey: key, version: latestVersion + 1 } });
    return this.get(studyId, actor);
  }

  async createShare(studyId: string, actor: Actor, input: { sectionKeys: VehicleStudySectionKey[]; expiresAt?: Date }, requestId?: string) {
    const study = await this.requireStudy(studyId, actor);
    const expiresAt = input.expiresAt ?? new Date(Date.now() + 7 * day);
    if (expiresAt <= new Date() || expiresAt.getTime() > Date.now() + 30 * day) throw new AppError(422, "INVALID_SHARE_EXPIRATION", "A study link must expire within the next 30 days.");
    const knownKeys = new Set(currentSections(study.sections).map((section) => section.key));
    if (input.sectionKeys.some((key) => !knownKeys.has(key))) throw new AppError(422, "STUDY_SECTION_NOT_FOUND", "The shared section is not present in this study.");
    const publicToken = randomBytes(32).toString("base64url");
    const passport = await prisma.$transaction(async (transaction) => {
      const createdPassport = await transaction.vehiclePassport.create({ data: { vehicleId: study.vehicleId, createdByUserId: actor.id, publicToken, visibility: "SHAREABLE", status: "ACTIVE", expiresAt, snapshot: { type: "VEHICLE_STUDY", studyId, sectionKeys: input.sectionKeys } as Prisma.InputJsonValue } });
      const share = await transaction.vehicleStudyShare.create({ data: { studyId, passportId: createdPassport.id, createdByUserId: actor.id, sectionKeys: jsonValue(input.sectionKeys) } });
      await writeAudit({ actorUserId: actor.id, vehicleId: study.vehicleId, action: "PASSPORT_SHARED", entityType: "VehicleStudyShare", entityId: share.id, requestId, metadata: { sectionCount: input.sectionKeys.length, expiresAt, isSimulated: study.isSimulated } }, transaction);
      return createdPassport;
    });
    return { shareId: (await prisma.vehicleStudyShare.findUniqueOrThrow({ where: { passportId: passport.id }, select: { id: true } })).id, passportId: passport.id, publicToken, publicUrl: `${env.PUBLIC_PASSPORT_URL.replace(/\/$/, "")}/${publicToken}`, expiresAt, sectionKeys: input.sectionKeys, isSimulated: study.isSimulated, limitations: ["El enlace muestra únicamente las secciones seleccionadas y oculta la identidad de propietarios.", "Un informe con datos simulados se marca como demostración."] };
  }

  async revokeShare(studyId: string, shareId: string, actor: Actor, requestId?: string) {
    const study = await this.requireStudy(studyId, actor);
    const share = await prisma.vehicleStudyShare.findFirst({ where: { id: shareId, studyId }, include: { passport: true } });
    if (!share) throw new AppError(404, "STUDY_SHARE_NOT_FOUND", "The requested study link is not available.");
    if (share.passport.status !== "REVOKED") {
      const revokedAt = new Date();
      await prisma.$transaction(async (transaction) => {
        await transaction.vehiclePassport.update({ where: { id: share.passportId }, data: { status: "REVOKED", revokedAt, revokedByUserId: actor.id } });
        await writeAudit({ actorUserId: actor.id, vehicleId: study.vehicleId, action: "PASSPORT_REVOKED", entityType: "VehicleStudyShare", entityId: share.id, requestId, metadata: { revokedAt } }, transaction);
      });
    }
    return { id: share.id, status: "REVOKED", revokedAt: new Date() };
  }

  private async getShare(publicToken: string) {
    return prisma.vehicleStudyShare.findFirst({
      where: { passport: { publicToken, status: "ACTIVE", visibility: "SHAREABLE", expiresAt: { gt: new Date() }, revokedAt: null } },
      include: { passport: { select: { id: true, publicToken: true, expiresAt: true, createdAt: true } }, study: { include: { vehicle: { select: { vin: true, plate: true, make: true, model: true, year: true } }, sections: { include: { observations: { orderBy: { observedAt: "desc" } } }, orderBy: [{ key: "asc" }, { version: "desc" }] } } } }
    });
  }

  private async sharedHistoryCoverage(share: NonNullable<Awaited<ReturnType<VehicleStudyService["getShare"]>>>) {
    const allowed = Array.isArray(share.sectionKeys) ? share.sectionKeys : [];
    if (!allowed.includes("HISTORY_COVERAGE")) return undefined;
    return vehicleHistoryCoverageService.analyzePublic(share.study.vehicleId);
  }

  private toPublicView(share: NonNullable<Awaited<ReturnType<VehicleStudyService["getShare"]>>>, historyCoverage?: Awaited<ReturnType<typeof vehicleHistoryCoverageService.analyzePublic>>) {
    const allowed = Array.isArray(share.sectionKeys) ? share.sectionKeys.filter((key): key is VehicleStudySectionKey => typeof key === "string" && ALL_SECTION_KEYS.includes(key as VehicleStudySectionKey)) : [];
    const sections = currentSections(share.study.sections).filter((section) => allowed.includes(section.key)).map((section) => {
      const identification = section.key === "IDENTIFICATION";
      const result = identification ? {
        make: share.study.vehicle.make, model: share.study.vehicle.model, year: share.study.vehicle.year,
        plateMasked: share.study.vehicle.plate ? mask(share.study.vehicle.plate) : null,
        vinMasked: share.study.vehicle.vin ? mask(share.study.vehicle.vin, 3) : null,
        catalogMatchStatus: asObject(section.result as Prisma.JsonValue | null).catalogMatchStatus
      } : scrubPublicData(section.result);
      return {
        key: section.key, label: sectionLabels[section.key], status: section.status, source: section.source, checkedAt: section.checkedAt,
        validUntil: section.validUntil, provenance: section.provenance, isSimulated: section.isSimulated, result,
        warnings: scrubPublicData(section.warnings),
        observations: section.observations.map((observation) => ({ id: observation.id, sourceEntityType: observation.sourceEntityType, sourceEntityId: observation.sourceEntityId, sourceName: observation.sourceName, provenance: observation.provenance, availability: observation.availability, observedAt: observation.observedAt, validUntil: observation.validUntil, isSimulated: observation.isSimulated, result: scrubPublicData(observation.result), evidence: publicEvidenceRefs(observation.evidenceRefs) }))
      };
    });
    return {
      type: "VEHICLE_STUDY_PASSPORT", studyId: share.studyId, publicToken: share.passport.publicToken, expiresAt: share.passport.expiresAt,
      createdAt: share.study.createdAt, mode: share.study.mode, status: share.study.status, isSimulated: share.study.isSimulated,
      vehicle: { make: share.study.vehicle.make, model: share.study.vehicle.model, year: share.study.vehicle.year, plateMasked: share.study.vehicle.plate ? mask(share.study.vehicle.plate) : null, vinMasked: share.study.vehicle.vin ? mask(share.study.vehicle.vin, 3) : null },
      sections, historyCoverage, coverage: { sharedSectionCount: sections.length, availableSectionCount: sections.filter((section) => section.status === "AVAILABLE").length },
      limitations: ["Este expediente incluye sólo las secciones compartidas por el propietario.", "Los datos no disponibles no permiten concluir que existan o no multas, gravámenes, defectos o accidentes.", "Los documentos y hashes respaldan trazabilidad, pero no prueban por sí solos que un procedimiento ocurrió.", "Los resultados de integridad, evidencia e identidad se presentan por separado.", share.study.isSimulated ? "DEMONSTRACIÓN: este estudio contiene datos simulados y no representa información real de una institución." : "Los datos de Engrain son distintos de los institucionales y no certifican el estado actual del vehículo."]
    };
  }

  async getPublicShare(publicToken: string, requestId?: string, ipAddress?: string) {
    const share = await this.getShare(publicToken);
    if (!share) return null;
    await writeAudit({ vehicleId: share.study.vehicleId, action: "PASSPORT_VIEWED", entityType: "VehicleStudyShare", entityId: share.id, requestId, ipAddress, metadata: { isSimulated: share.study.isSimulated } });
    return { passport: this.toPublicView(share, await this.sharedHistoryCoverage(share)) };
  }

  async publicReport(publicToken: string) {
    const share = await this.getShare(publicToken);
    if (!share) throw new AppError(404, "STUDY_SHARE_NOT_FOUND", "The shared vehicle study is not available.");
    await writeAudit({ vehicleId: share.study.vehicleId, action: "PASSPORT_VIEWED", entityType: "VehicleStudyShare", entityId: share.id, metadata: { report: "PUBLIC_PDF", isSimulated: share.study.isSimulated } });
    return this.toPublicView(share, await this.sharedHistoryCoverage(share));
  }

  async publicView(publicToken: string) {
    const share = await this.getShare(publicToken);
    if (!share) throw new AppError(404, "STUDY_SHARE_NOT_FOUND", "The shared vehicle study is not available.");
    await writeAudit({ vehicleId: share.study.vehicleId, action: "PASSPORT_VIEWED", entityType: "VehicleStudyShare", entityId: share.id, metadata: { view: "PUBLIC_STUDY", isSimulated: share.study.isSimulated } });
    return this.toPublicView(share, await this.sharedHistoryCoverage(share));
  }

  async privateReport(studyId: string, actor: Actor) {
    const study = await this.requireStudy(studyId, actor);
    await writeAudit({ actorUserId: actor.id, vehicleId: study.vehicleId, action: "VEHICLE_STUDY_REPORT_DOWNLOADED", entityType: "VehicleStudy", entityId: study.id, metadata: { isSimulated: study.isSimulated } });
    const latest = currentSections(study.sections);
    return { studyId: study.id, mode: study.mode, status: study.status, isSimulated: study.isSimulated, createdAt: study.createdAt, vehicle: { vin: study.vehicle.vin, plate: study.vehicle.plate, make: study.vehicle.make, model: study.vehicle.model, year: study.vehicle.year }, sections: latest.map((section) => ({ key: section.key, label: sectionLabels[section.key], status: section.status, source: section.source, checkedAt: section.checkedAt, validUntil: section.validUntil, provenance: section.provenance, isSimulated: section.isSimulated, result: section.result, warnings: section.warnings, observations: section.observations.map((observation) => ({ sourceName: observation.sourceName, provenance: observation.provenance, availability: observation.availability, observedAt: observation.observedAt, validUntil: observation.validUntil, isSimulated: observation.isSimulated, result: observation.result, evidenceRefs: observation.evidenceRefs })) })), limitations: ["El estudio refleja únicamente registros disponibles y consultas documentadas en la fecha indicada.", "La falta de información no demuestra que no existan multas, gravámenes, accidentes, defectos o pagos pendientes.", "Los hashes acreditan integridad de los archivos registrados, no la veracidad del contenido ni que un procedimiento haya ocurrido.", "Ningún resultado constituye certificación mecánica, registral, legal ni tributaria.", study.isSimulated ? "DEMONSTRACIÓN: contiene información generada para pruebas y no debe usarse como informe real." : "Los adaptadores institucionales que requieren portal manual siguen indicados como pendientes."] };
  }

  async ask(studyId: string, actor: Actor, question: string, conversationId?: string, requestId?: string) {
    const study = await this.requireStudy(studyId, actor);
    return ragService.ask({ vehicleId: study.vehicleId, question, conversationId }, actor, requestId);
  }

  async askPublic(publicToken: string, question: string, requestId?: string, ipAddress?: string) {
    const share = await this.getShare(publicToken);
    if (!share) throw new AppError(404, "STUDY_SHARE_NOT_FOUND", "The shared vehicle study is not available.");
    const allowed = Array.isArray(share.sectionKeys) ? share.sectionKeys.filter((key): key is VehicleStudySectionKey => typeof key === "string" && ALL_SECTION_KEYS.includes(key as VehicleStudySectionKey)) : [];
    const sections = currentSections(share.study.sections).filter((section) => allowed.includes(section.key));
    const terms = question.toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z0-9]{3,}/g) ?? [];
    const sources = sections.flatMap((section) => {
      const candidates = section.observations.length ? section.observations : [{ id: section.id, sourceEntityType: "VehicleStudySection", sourceEntityId: section.id, sourceName: sectionLabels[section.key], provenance: section.provenance, availability: section.status, observedAt: section.checkedAt, isSimulated: section.isSimulated, result: section.result }];
      return candidates.map((source) => {
        const content = JSON.stringify(source.result ?? "").toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, " ") + ` ${section.key} ${sectionLabels[section.key]} ${sectionSearchAliases[section.key].join(" ")} ${section.status}`;
        const score = terms.reduce((count, term) => count + (content.includes(term) ? 1 : 0), 0);
        return { section, source, score };
      }).filter((item) => item.score > 0);
    }).sort((left, right) => right.score - left.score).slice(0, 6);
    const references = sources.map(({ section, source }, index) => ({ key: `S${index + 1}`, section: section.key, sectionLabel: sectionLabels[section.key], source: source.sourceName, sourceEntityType: source.sourceEntityType, sourceEntityId: source.sourceEntityId, availability: source.availability, observedAt: source.observedAt, isSimulated: source.isSimulated }));
    const answer = references.length
      ? `La información autorizada compartida coincide con ${references.length} fuente(s) citada(s). Revisa su estado de disponibilidad y fecha; si la sección requiere consulta manual, no hay una respuesta institucional confirmada. ${share.study.isSimulated ? "Este expediente es una demostración con datos simulados." : "La falta de información no demuestra que el hecho consultado no exista."}`
      : "No encontré evidencia autorizada en las secciones compartidas para responder. Esto no demuestra que el hecho consultado no exista; solicita al propietario compartir la sección o verifica la fuente correspondiente.";
    await writeAudit({ vehicleId: share.study.vehicleId, action: "RAG_QUERY_REQUESTED", entityType: "VehicleStudyShare", entityId: share.id, requestId, ipAddress, metadata: { questionHash: sha256(question), citationCount: references.length, provider: "LOCAL_SHARED_EVIDENCE", simulated: share.study.isSimulated } });
    return { answer, provider: "LOCAL_SHARED_EVIDENCE", references, evidenceSufficient: references.length > 0, limitations: ["La consulta se limita a las secciones expresamente compartidas.", "No se envía la pregunta ni la información a un proveedor de IA externo.", "La respuesta no certifica el estado mecánico, registral, legal ni tributario del vehículo."] };
  }
}

export const vehicleStudyService = new VehicleStudyService();

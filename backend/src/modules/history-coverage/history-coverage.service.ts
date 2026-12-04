import { createHash } from "node:crypto";
import { Prisma } from "../../generated/prisma/client";

import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAudit } from "../../shared/services/audit.service";
import { mayManageVehicle } from "../vehicles/vehicle-access.policy";
import { vehicleService } from "../vehicles/vehicle.service";
import { ServiceVerificationProjections } from "../service-verification/service-verification.service";
import type { UserRole } from "../../generated/prisma/client";
import type { CreateMaintenanceExpectationInput } from "./history-coverage.schemas";
import {
  calculateHistoryCoverage,
  type CoverageAnalysisInput,
  type CoverageExpectation,
  type CoverageMaintenanceRecord,
  type CoverageMileagePoint,
  type CoverageOtherRecord,
  type CoverageStudySource
} from "./history-coverage.analysis";

const MAX_HISTORY_ROWS = 1_000;
type CoverageActor = { id: string; role: UserRole };

const inputJson = (value: unknown): Prisma.InputJsonValue => value as Prisma.InputJsonValue;

const readStringArray = (value: Prisma.JsonValue): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];

const normalizedServiceKey = (value: string): string => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLocaleLowerCase("es")
  .trim()
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "")
  .slice(0, 80);

const toCoverageExpectation = (row: {
  id: string;
  serviceKey: string;
  name: string;
  matchTerms: Prisma.JsonValue;
  intervalKm: number | null;
  intervalDays: number | null;
  sourceType: string;
  sourceName: string;
  sourceReference: string | null;
  sourceVerifiedAt: Date | null;
}): CoverageExpectation => ({
  id: row.id,
  serviceKey: row.serviceKey,
  name: row.name,
  matchTerms: readStringArray(row.matchTerms),
  intervalKm: row.intervalKm,
  intervalDays: row.intervalDays,
  sourceType: row.sourceType,
  sourceName: row.sourceName,
  sourceReference: row.sourceReference,
  sourceVerifiedAt: row.sourceVerifiedAt
});

export class VehicleHistoryCoverageService {
  private async requireVehicleAccess(vehicleId: string, actor: CoverageActor) {
    return vehicleService.accessFor(vehicleId, actor);
  }

  private async buildAnalysis(vehicleId: string): Promise<ReturnType<typeof calculateHistoryCoverage>> {
    const vehicle = await prisma.vehicle.findUnique({
      where: { id: vehicleId },
      select: { id: true, year: true, mileageKm: true, createdAt: true, isSimulated: true }
    });
    if (!vehicle) throw new AppError(404, "VEHICLE_NOT_FOUND", "The requested vehicle does not exist.");

    const [maintenanceRows, mileageRows, diagnosticRows, workOrderRows, inspectionRows, expectations, study] = await Promise.all([
      prisma.maintenanceRecord.findMany({
        where: { vehicleId },
        select: {
          id: true, title: true, description: true, status: true, recordSource: true, identityStatus: true,
          evidenceStatus: true, integrityStatus: true, performedAt: true, createdAt: true, mileageKm: true, isSimulated: true,
          workshop: { select: { name: true } }, organization: { select: { type: true } },
          evidences: { select: { id: true } }, procedures: { select: { name: true } }
        },
        orderBy: [{ performedAt: "asc" }, { createdAt: "asc" }],
        take: MAX_HISTORY_ROWS
      }),
      prisma.vehicleMileageLog.findMany({
        where: { vehicleId },
        select: { id: true, mileageKm: true, recordedAt: true, recordSource: true, inconsistencyDetected: true, inconsistencyReason: true },
        orderBy: [{ recordedAt: "asc" }, { createdAt: "asc" }],
        take: MAX_HISTORY_ROWS
      }),
      prisma.diagnosticScan.findMany({
        where: { vehicleId },
        select: { id: true, scannedAt: true, createdAt: true, mileageKm: true, recordSource: true, isSimulated: true, status: true },
        orderBy: [{ scannedAt: "asc" }, { createdAt: "asc" }],
        take: MAX_HISTORY_ROWS
      }),
      prisma.workOrder.findMany({
        where: { vehicleId },
        select: { id: true, reference: true, title: true, openedAt: true, createdAt: true, organization: { select: { type: true } } },
        orderBy: [{ openedAt: "asc" }, { createdAt: "asc" }],
        take: MAX_HISTORY_ROWS
      }),
      prisma.vehicleInspectionRecord.findMany({
        where: { vehicleId },
        select: { id: true, inspectedAt: true, createdAt: true, externalRecord: { select: { providerId: true, method: true, retrievedAt: true, isSimulated: true, status: true } } },
        orderBy: [{ inspectedAt: "asc" }, { createdAt: "asc" }],
        take: MAX_HISTORY_ROWS
      }),
      prisma.maintenanceExpectation.findMany({ where: { vehicleId, isActive: true }, orderBy: [{ serviceKey: "asc" }, { createdAt: "asc" }] }),
      prisma.vehicleStudy.findFirst({
        where: { vehicleId },
        orderBy: { createdAt: "desc" },
        select: { sections: { select: { id: true, key: true, status: true, source: true, checkedAt: true, validUntil: true, isSimulated: true }, orderBy: [{ checkedAt: "desc" }] } }
      })
    ]);

    const verificationByRecord = await ServiceVerificationProjections.forVehicle(vehicleId);
    const maintenanceRecords: CoverageMaintenanceRecord[] = maintenanceRows.map((record) => {
      const verification = verificationByRecord.get(record.id) as { state?: string } | undefined;
      return {
        id: record.id,
        title: record.title,
        description: record.description,
        status: record.status,
        recordSource: record.recordSource,
        identityStatus: record.identityStatus,
        evidenceStatus: record.evidenceStatus,
        integrityStatus: record.integrityStatus,
        performedAt: record.performedAt,
        recordedAt: record.createdAt,
        mileageKm: record.mileageKm,
        workshopName: record.workshop?.name ?? null,
        organizationType: record.organization?.type ?? null,
        evidenceCount: record.evidences.length,
        procedureNames: record.procedures.map((procedure) => procedure.name),
        isSimulated: record.isSimulated,
        verificationState: verification?.state ?? null
      };
    });

    const mileagePoints: CoverageMileagePoint[] = mileageRows.map((row) => ({ ...row, isSimulated: row.recordSource === "SIMULATED" }));
    const otherRecords: CoverageOtherRecord[] = [
      ...diagnosticRows.map((row) => ({
        id: row.id,
        type: "DIAGNOSTIC" as const,
        occurredAt: row.scannedAt,
        recordedAt: row.createdAt,
        recordSource: row.recordSource,
        mileageKm: row.mileageKm,
        isSimulated: row.isSimulated,
        label: `Diagnóstico ${row.status}`
      })),
      ...workOrderRows.map((row) => ({
        id: row.id,
        type: "WORK_ORDER" as const,
        occurredAt: row.openedAt,
        recordedAt: row.createdAt,
        recordSource: row.organization.type === "WORKSHOP" ? "WORKSHOP_RECORDED" : "OWNER_DECLARED",
        isSimulated: false,
        label: `${row.reference} ${row.title}`
      })),
      ...inspectionRows.filter((row) => row.inspectedAt !== null).map((row) => ({
        id: row.id,
        type: "INSPECTION" as const,
        occurredAt: row.inspectedAt!,
        recordedAt: row.createdAt,
        recordSource: row.externalRecord.method,
        isSimulated: row.externalRecord.isSimulated,
        label: `Inspección ${row.externalRecord.providerId} (${row.externalRecord.status})`
      }))
    ];

    const studySources: CoverageStudySource[] = (study?.sections ?? []).map((section) => ({
      id: section.id,
      name: section.source,
      status: section.status,
      checkedAt: section.checkedAt,
      validUntil: section.validUntil,
      provenance: section.source,
      isSimulated: section.isSimulated
    }));

    const analysisInput: CoverageAnalysisInput = {
      vehicle,
      analysisDate: new Date(),
      maintenanceRecords,
      mileagePoints,
      otherRecords,
      expectations: expectations.map(toCoverageExpectation),
      studySources
    };
    return calculateHistoryCoverage(analysisInput);
  }

  async analyze(vehicleId: string, actor: CoverageActor) {
    await this.requireVehicleAccess(vehicleId, actor);
    return this.buildAnalysis(vehicleId);
  }

  async analyzePublic(vehicleId: string) {
    // Callers must first validate an active, unexpired, explicitly shared passport token.
    const analysis = await this.buildAnalysis(vehicleId);
    return {
      status: analysis.status,
      isSimulated: analysis.isSimulated,
      metrics: analysis.metrics,
      historyAvailability: analysis.historyAvailability,
      dataSources: analysis.dataSources,
      expectedServices: analysis.expectedServices.map(({ id, serviceKey, name, intervalKm, intervalDays, sourceType, sourceName, sourceReference, sourceVerified, matchingRecordCount, assessment }) => ({ id, serviceKey, name, intervalKm, intervalDays, sourceType, sourceName, sourceReference, sourceVerified, matchingRecordCount, assessment })),
      documentedServices: analysis.documentedServices,
      missingDocumentation: analysis.missingDocumentation,
      inconsistencies: analysis.inconsistencies,
      records: analysis.records,
      calculationMethod: analysis.calculationMethod,
      limitations: analysis.limitations
    };
  }

  async listExpectations(vehicleId: string, actor: CoverageActor) {
    await this.requireVehicleAccess(vehicleId, actor);
    const rows = await prisma.maintenanceExpectation.findMany({
      where: { vehicleId, isActive: true },
      orderBy: [{ serviceKey: "asc" }, { createdAt: "asc" }],
      select: { id: true, serviceKey: true, name: true, matchTerms: true, intervalKm: true, intervalDays: true, sourceType: true, sourceName: true, sourceReference: true, sourceVerifiedAt: true, createdAt: true }
    });
    return rows.map((row) => ({ ...row, matchTerms: readStringArray(row.matchTerms) }));
  }

  async createOwnerExpectation(vehicleId: string, actor: CoverageActor, input: CreateMaintenanceExpectationInput, requestId?: string) {
    const access = await this.requireVehicleAccess(vehicleId, actor);
    if (actor.role !== "VEHICLE_OWNER" || access !== "OWNER") {
      throw new AppError(403, "CURRENT_VEHICLE_OWNER_REQUIRED", "Only the current vehicle owner may configure a custom service interval.");
    }
    const serviceKey = normalizedServiceKey(input.serviceKey || input.name);
    if (!serviceKey) throw new AppError(422, "INVALID_SERVICE_KEY", "A service key must contain letters or numbers.");
    const existing = await prisma.maintenanceExpectation.findFirst({ where: { vehicleId, serviceKey, sourceType: "OWNER_CUSTOM", isActive: true }, select: { id: true } });
    if (existing) throw new AppError(409, "EXPECTATION_ALREADY_CONFIGURED", "An active custom interval already exists for this service.");

    const expectation = await prisma.maintenanceExpectation.create({
      data: {
        vehicleId,
        createdByUserId: actor.id,
        serviceKey,
        name: input.name,
        matchTerms: inputJson([...new Set([input.name, ...input.matchTerms])]),
        intervalKm: input.intervalKm,
        intervalDays: input.intervalDays,
        sourceType: "OWNER_CUSTOM",
        sourceName: "Configuración personalizada del propietario",
        sourceVerifiedAt: null
      }
    });
    await writeAudit({ actorUserId: actor.id, vehicleId, action: "CREATE", entityType: "MaintenanceExpectation", entityId: expectation.id, requestId, metadata: { sourceType: expectation.sourceType, serviceKey, intervalKm: expectation.intervalKm, intervalDays: expectation.intervalDays } });
    return { ...expectation, matchTerms: readStringArray(expectation.matchTerms) };
  }

  async recalculate(vehicleId: string, actor: CoverageActor, requestId?: string) {
    const access = await this.requireVehicleAccess(vehicleId, actor);
    if (!mayManageVehicle(access)) throw new AppError(403, "VEHICLE_MANAGE_ACCESS_REQUIRED", "Owner or MANAGE access is required to save a coverage evaluation.");
    const analysis = await this.buildAnalysis(vehicleId);
    const resultHash = createHash("sha256").update(JSON.stringify(analysis)).digest("hex");
    const evaluation = await prisma.$transaction(async (transaction) => {
      const saved = await transaction.historyCoverageEvaluation.create({
        data: {
          vehicleId,
          requestedByUserId: actor.id,
          analysisDate: new Date(analysis.analysisDate),
          analysisPeriodStart: analysis.metrics.firstKnownRecordAt ? new Date(analysis.metrics.firstKnownRecordAt) : null,
          analysisPeriodEnd: new Date(analysis.analysisDate),
          dataSources: inputJson(analysis.dataSources),
          expectedServices: inputJson(analysis.expectedServices),
          documentedServices: inputJson(analysis.documentedServices),
          missingDocumentation: inputJson(analysis.missingDocumentation),
          inconsistencies: inputJson(analysis.inconsistencies),
          calculationMethod: analysis.calculationMethod,
          isSimulated: analysis.isSimulated,
          resultHash
        }
      });
      await transaction.auditLog.create({
        data: {
          actorUserId: actor.id,
          vehicleId,
          action: "CREATE",
          entityType: "HistoryCoverageEvaluation",
          entityId: saved.id,
          requestId,
          metadata: { resultHash, totalRecordCount: analysis.metrics.totalRecordCount, expectedServicesWithoutRecordCount: analysis.metrics.expectedServicesWithoutRecordCount, inconsistencyCount: analysis.metrics.inconsistencyCount, isSimulated: analysis.isSimulated }
        }
      });
      return saved;
    });
    return { ...analysis, evaluation: { id: evaluation.id, createdAt: evaluation.createdAt.toISOString(), resultHash } };
  }
}

export const vehicleHistoryCoverageService = new VehicleHistoryCoverageService();

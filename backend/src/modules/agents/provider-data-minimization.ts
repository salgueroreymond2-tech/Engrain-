type JsonRecord = Record<string, unknown>;

const asRecord = (value: unknown): JsonRecord =>
  value && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : {};
const asArray = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const pick = (value: unknown, keys: string[]): JsonRecord => {
  const record = asRecord(value);
  return Object.fromEntries(keys.filter((key) => record[key] !== undefined).map((key) => [key, record[key]]));
};

/** A strict allowlist for data sent to external model providers. Never pass whole tool results. */
export const minimizeProviderToolData = (toolName: string, value: unknown): JsonRecord => {
  const data = asRecord(value);
  switch (toolName) {
    case "getVehicleInformation":
      return pick(data, ["make", "model", "year", "currentMileageKm", "dataSource", "isSimulated"]);
    case "getDiagnosticScans":
      return {
        count: data.count,
        isSimulated: data.isSimulated,
        scans: asArray(data.scans).slice(0, 25).map((scan) => {
          const item = asRecord(scan);
          return {
            ...pick(item, ["status", "mileageKm", "isSimulated", "physicalConnectionVerified"]),
            troubleCodes: asArray(item.troubleCodes).slice(0, 100).map((troubleCode) => pick(troubleCode, ["code", "severity", "status"]))
          };
        })
      };
    case "getDiagnosticCodes":
      return {
        source: data.source,
        unavailableCodes: asArray(data.unavailableCodes).filter((item): item is string => typeof item === "string"),
        codes: asArray(data.codes).slice(0, 100).map((item) => pick(item, ["code", "title", "plainLanguage", "severity", "isDemo"]))
      };
    case "getMaintenanceRecords":
      return {
        count: data.count,
        isSimulated: data.isSimulated,
        records: asArray(data.records).slice(0, 30).map((item) => pick(item, ["status", "recordSource", "identityStatus", "evidenceStatus", "integrityStatus", "performedAt", "mileageKm", "isSimulated"]))
      };
    case "getPreventiveMaintenance":
      return {
        ...pick(data, ["currentMileageKm", "mileageRecordedAt", "isSimulated", "warningKm", "warningDays"]),
        items: asArray(data.items).slice(0, 30).map((item) => ({
          ...pick(item, ["serviceType", "status", "sourceType", "intervalKm", "intervalDays", "nextDueMileageKm", "nextDueAt", "remainingKm"]),
          lastService: pick(asRecord(item).lastService, ["performedAt", "mileageKm", "recordSource"])
        }))
      };
    case "getVehicleMileage":
      return {
        currentMileageKm: data.currentMileageKm,
        inconsistencyCount: data.inconsistencyCount,
        isSimulated: data.isSimulated,
        logs: asArray(data.logs).slice(0, 40).map((item) => pick(item, ["mileageKm", "recordSource", "recordedAt", "inconsistencyDetected", "isSimulated"]))
      };
    case "getVehicleHistoryCoverage": {
      const metrics = pick(data.metrics, ["totalRecordCount", "verifiedRecordCount", "declaredRecordCount", "unverifiedRecordCount", "inconsistencyCount"]);
      const expectedServices = asArray(data.expectedServices).slice(0, 50).map((item) => pick(item, ["intervalKm", "intervalDays", "matchingRecordCount", "assessment", "sourceType", "sourceVerified"]));
      const documentedServices = asArray(data.documentedServices).slice(0, 100).map((item) => pick(item, ["verificationState", "source", "occurredAt", "mileageKm", "evidenceCount"]));
      return { status: data.status, isSimulated: data.isSimulated, metrics, expectedServices, documentedServices };
    }
    case "getVehicleTriageEvaluations":
      return {
        count: data.count,
        isSimulated: data.isSimulated,
        evaluations: asArray(data.evaluations).slice(0, 30).map((item) => pick(item, ["maintenanceType", "urgencyScore", "safetyAlert", "reviewStatus", "provider", "reportSource", "isSimulated"]))
      };
    case "getVehicleDocuments": {
      const documents = asArray(data.documents).slice(0, 100).map(asRecord);
      const byType: Record<string, number> = {};
      const byMimeType: Record<string, number> = {};
      for (const document of documents) {
        const type = typeof document.type === "string" ? document.type : "UNKNOWN";
        const mimeType = typeof document.mimeType === "string" ? document.mimeType : "UNKNOWN";
        byType[type] = (byType[type] ?? 0) + 1;
        byMimeType[mimeType] = (byMimeType[mimeType] ?? 0) + 1;
      }
      return { count: typeof data.count === "number" ? data.count : documents.length, byType, byMimeType, binaryContentAccessed: false };
    }
    case "getOfficialVehicleStudy":
      return {
        available: data.available === true,
        status: data.status,
        sections: asArray(data.sections).slice(0, 30).map((item) => {
          const section = asRecord(item);
          return pick(section, ["key", "status", "provenance", "checkedAt", "validUntil", "isSimulated"]);
        })
      };
    case "getWorkshopOrders":
      return pick(data, ["count", "sampleCount", "truncated", "openCount", "overdueReviewCount"]);
    case "retrieveAutomotiveKnowledge":
      return {
        retrievalStrategy: data.retrievalStrategy,
        filteredChunkCount: data.filteredChunkCount,
        sources: asArray(data.sources).slice(0, 8).map((item) => {
          const source = asRecord(item);
          return {
            title: typeof source.title === "string" ? source.title.slice(0, 160) : "Fuente Engrain",
            sourceType: source.sourceType,
            excerpt: typeof source.excerpt === "string" ? source.excerpt.slice(0, 600) : ""
          };
        })
      };
    default:
      return { unavailableToExternalProvider: true };
  }
};

export const EXTERNAL_AGENT_TOOLS = new Set([
  "getPreventiveMaintenance",
  "getVehicleInformation",
  "getDiagnosticScans",
  "getDiagnosticCodes",
  "getMaintenanceRecords",
  "getVehicleMileage",
  "getVehicleHistoryCoverage",
  "getVehicleTriageEvaluations",
  "getVehicleDocuments",
  "getOfficialVehicleStudy",
  "getWorkshopOrders",
  "retrieveAutomotiveKnowledge"
]);

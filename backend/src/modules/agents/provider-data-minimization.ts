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
    case "getWorkshopOrders":
      return pick(data, ["count", "sampleCount", "truncated", "openCount", "overdueReviewCount"]);
    default:
      return { unavailableToExternalProvider: true };
  }
};

export const EXTERNAL_AGENT_TOOLS = new Set([
  "getVehicleInformation",
  "getDiagnosticScans",
  "getDiagnosticCodes",
  "getMaintenanceRecords",
  "getVehicleMileage",
  "getVehicleHistoryCoverage",
  "getVehicleTriageEvaluations",
  "getWorkshopOrders"
]);

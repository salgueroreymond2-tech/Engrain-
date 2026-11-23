export type HistoryCoverageRecord = {
  id: string;
  type: string;
  status: string;
  occurredAt: string | null;
  recordedAt?: string;
  name?: string;
  label?: string;
  source?: string;
  mileageKm?: number | null;
  expectedMileageKm?: number | null;
  limitation?: string;
  evidenceStatus?: string;
  verificationState?: string;
};

export type HistoryCoverageResult = {
  vehicleId: string;
  analysisDate: string;
  status: "DOCUMENTED" | "EXPECTED_WITHOUT_RECORD" | "UNKNOWN_HISTORY" | "OWNER_DECLARED" | "UNDER_REVIEW" | string;
  isSimulated: boolean;
  metrics: {
    totalRecordCount: number;
    workshopIdentifiedRecordCount: number;
    evidenceBackedRecordCount: number;
    expectedServicesWithoutRecordCount: number;
    inconsistencyCount: number;
    firstKnownRecordAt: string | null;
    lastKnownRecordAt: string | null;
    currentMileageKm: number;
    coveredCalendarYears: Array<{ year: number; recordCount: number }>;
    calendarYearsWithoutEngrainEvents: number[];
  };
  historyAvailability: { state: string; availableFrom: string | null; message: string };
  dataSources: Array<{ type: string; availableCount: number; simulatedCount: number; latestCheckAt?: string }>;
  expectedServices: Array<{
    id: string;
    serviceKey: string;
    name: string;
    intervalKm: number | null;
    intervalDays: number | null;
    sourceType: string;
    sourceName: string;
    sourceReference: string | null;
    sourceVerified: boolean;
    matchingRecordCount: number;
    assessment: string;
  }>;
  documentedServices: Array<{
    id: string;
    name: string;
    occurredAt: string | null;
    recordedAt: string;
    mileageKm: number | null;
    source: string;
    authorIdentity: string;
    evidenceStatus: string;
    evidenceCount: number;
    integrityStatus: string;
    verificationState: string;
    workshop: string | null;
    isSimulated: boolean;
  }>;
  missingDocumentation: Array<{
    expectationId: string;
    serviceKey: string;
    serviceName: string;
    status: string;
    expectedMileageKm: number | null;
    expectedAt: string | null;
    intervalBasis: string;
    sourceType: string;
    sourceName: string;
    sourceReference: string | null;
    lastMatchingRecordId: string;
    explanation: string;
    limitation: string;
  }>;
  inconsistencies: Array<{ type: string; recordIds: string[]; occurredAt: string | null; message: string }>;
  records: HistoryCoverageRecord[];
  calculationMethod: string;
  limitations: string[];
};

export type CreateMaintenanceExpectation = {
  serviceKey: string;
  name: string;
  matchTerms?: string[];
  intervalKm?: number;
  intervalDays?: number;
};

export type MaintenanceExpectationRecord = Omit<HistoryCoverageResult["expectedServices"][number], "matchingRecordCount" | "assessment"> & {
  matchTerms: string[];
  createdAt: string;
};

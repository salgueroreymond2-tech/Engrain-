import type {
  DecisionCategory,
  DecisionDepartment,
  DecisionPriority,
  DecisionProviderType,
  DecisionSubjectType,
  DiagnosticTroubleCodeSeverity,
  UserRole
} from "../../generated/prisma/client";

export type DecisionActor = { id: string; role: UserRole };

export type DecisionContext = {
  vehicle: { id: string; make: string; model: string; year: number; mileageKm: number; registeredOrganizationId: string | null };
  subjectType: DecisionSubjectType;
  subjectId?: string;
  description: string;
  documentText?: string;
  diagnostics: Array<{
    id: string;
    scannedAt: Date;
    isSimulated: boolean;
    troubleCodes: Array<{ code: string; severity: DiagnosticTroubleCodeSeverity; description: string | null }>;
  }>;
  mileageLogs: Array<{ id: string; mileageKm: number; recordedAt: Date; inconsistencyDetected: boolean; inconsistencyReason: string | null }>;
  maintenanceCount: number;
};

export type DecisionSignals = {
  category: DecisionCategory;
  priority: DecisionPriority;
  responsibleDepartment: DecisionDepartment;
  confidence?: number;
  providerResponse?: Record<string, unknown>;
};

export type DecisionProviderResult = DecisionSignals & {
  provider: DecisionProviderType;
  model: string;
};

export type DecisionProvider = {
  readonly key: DecisionProviderType;
  readonly model: string;
  isConfigured(): boolean;
  decide(context: DecisionContext): Promise<DecisionProviderResult>;
};

export type PolicyDecision = DecisionProviderResult & {
  recommendedAction: string;
  requiresHumanReview: true;
  reasonCodes: string[];
};

export type ClefIntegrationStatus = "ACTIVE" | "PENDING_CREDENTIALS" | "FALLBACK_AFTER_ERROR" | "BLOCKED_BY_SAFETY_POLICY";

export type MaintenanceStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type MaintenanceCategory =
  | 'OIL_CHANGE' | 'FILTER_CHANGE' | 'BRAKES' | 'BATTERY' | 'TIRES' | 'TRANSMISSION'
  | 'SUSPENSION' | 'COOLING' | 'GENERAL_INSPECTION' | 'MECHANICAL_REPAIR' | 'ELECTRICAL_REPAIR' | 'OTHER';
export type MaintenanceResponsibleType = 'OWNER' | 'WORKSHOP_DECLARED' | 'MECHANIC_DECLARED' | 'UNSPECIFIED';
export type MaintenanceRecordSource = 'OWNER_DECLARED' | 'EVIDENCE_BACKED' | 'WORKSHOP_RECORDED' | 'OBD2_DEVICE' | 'SIMULATED';

export interface MaintenancePart {
  id?: string;
  name: string;
  partNumber?: string;
  quantity: number;
  unitCostCents?: number;
}

export interface MaintenanceEvidence {
  id: string;
  fileName: string;
  type: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  createdAt: string;
}

export interface Maintenance {
  id: string;
  vehicleId: string;
  createdById: string;
  status: MaintenanceStatus;
  title: string;
  category?: MaintenanceCategory;
  description?: string;
  dueDate?: string;
  performedAt?: string;
  completedAt?: string;
  mileageKm?: number;
  responsibleType?: MaintenanceResponsibleType;
  responsibleLabel?: string;
  laborCostCents?: number;
  currency?: 'CRC' | 'USD';
  recordSource?: MaintenanceRecordSource;
  recordType?: 'MAINTENANCE_RECORD' | 'MAINTENANCE_SCHEDULE';
  scheduleStatus?: 'ACTIVE' | 'PAUSED' | 'COMPLETED';
  integrityStatus?: string;
  evidenceStatus?: string;
  identityStatus?: string;
  version?: number;
  supersedesId?: string;
  correctionReason?: string;
  parts?: MaintenancePart[];
  evidences?: MaintenanceEvidence[];
  scheduleWarning?: string;
  isSimulated?: boolean;
  createdAt: string;
  updatedAt: string;
  intervalKm?: number;
  intervalDays?: number;
  sourceType?: string;
  sourceName?: string;
  sourceReference?: string;
  reminderEnabled?: boolean;
  reminderConsentAt?: string;
  postponedUntil?: string;
  reminderStatus?: 'UPCOMING' | 'OVERDUE' | 'POSTPONED' | 'NOT_DUE' | 'UNKNOWN' | 'CANCELLED';
  scheduleStatus?: string;
  recordType?: 'MAINTENANCE_RECORD' | 'MAINTENANCE_SCHEDULE';
  isSimulated?: boolean;
}

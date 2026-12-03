export type MaintenanceStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export interface Maintenance {
  id: string;
  vehicleId: string;
  createdById: string;
  status: MaintenanceStatus;
  title: string;
  description?: string;
  dueDate?: string;
  completedAt?: string;
  mileageKm?: number;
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

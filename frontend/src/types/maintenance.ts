export type MaintenanceStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export interface Maintenance {
  id: string;
  vehicleId: string;
  createdById: string;
  createdByName?: string;
  status: MaintenanceStatus;
  title: string;
  description?: string;
  dueDate?: string;
  completedAt?: string;
  mileageKm?: number;
  createdAt: string;
  updatedAt: string;
  recordType?: 'MAINTENANCE_RECORD' | 'MAINTENANCE_SCHEDULE';
  recordSource?: string;
  integrityStatus?: string;
  evidenceStatus?: string;
  identityStatus?: string;
  isSimulated?: boolean;
  workOrderId?: string;
  workshopId?: string;
  workshopName?: string;
  workOrder?: { id: string; reference: string; status: string; closedAt?: string; items: Array<{ id: string; description: string; type: string; status: string }> };
  procedures?: Array<{ id: string; name: string; description?: string; completedAt?: string }>;
  parts?: Array<{ id: string; name: string; partNumber?: string; quantity: number; unitCostCents?: number }>;
  evidences?: Array<{ id: string; type: string; category: string; description?: string; fileName: string; mimeType: string; sizeBytes: number; sha256: string; createdAt: string; uploadedByUserId: string; uploadedBy: { name: string }; workOrderLineItemId?: string }>;
}

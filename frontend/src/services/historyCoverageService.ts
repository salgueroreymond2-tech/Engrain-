import { apiClient } from '../lib/api-client';
import { CreateMaintenanceExpectation, HistoryCoverageResult, MaintenanceExpectationRecord } from '../types/history-coverage';

export const historyCoverageService = {
  get(vehicleId: string) {
    return apiClient<HistoryCoverageResult>(`/vehicles/${vehicleId}/history-coverage`);
  },

  getExpectations(vehicleId: string) {
    return apiClient<MaintenanceExpectationRecord[]>(`/vehicles/${vehicleId}/maintenance-expectations`);
  },

  createExpectation(vehicleId: string, input: CreateMaintenanceExpectation) {
    return apiClient<MaintenanceExpectationRecord>(`/vehicles/${vehicleId}/maintenance-expectations`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  recalculate(vehicleId: string) {
    return apiClient<HistoryCoverageResult>(`/vehicles/${vehicleId}/history-coverage/recalculate`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  async uploadEvidence(vehicleId: string, file: File) {
    const mimeType = file.type as 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';
    const type = mimeType === 'application/pdf' ? 'INVOICE' : 'IMAGE';
    return apiClient<{ evidence: { id: string; sha256: string; fileName: string } }>(`/vehicles/${vehicleId}/evidences`, {
      method: 'POST',
      body: file,
      headers: {
        'Content-Type': 'application/octet-stream',
        'x-evidence-filename': encodeURIComponent(file.name),
        'x-evidence-mime-type': mimeType,
        'x-evidence-type': type,
      },
    });
  },

  createOwnerDeclaredMaintenance(vehicleId: string, input: {
    title: string;
    description?: string;
    performedAt?: string;
    mileageKm?: number;
    evidenceIds: string[];
  }) {
    return apiClient<{ maintenance: { id: string } }>(`/vehicles/${vehicleId}/maintenance-records`, {
      method: 'POST',
      body: JSON.stringify({ ...input, recordSource: 'OWNER_DECLARED', evidenceIds: input.evidenceIds, parts: [] }),
    });
  },

  finalizeMaintenance(maintenanceId: string) {
    return apiClient<{ maintenance: { id: string } }>(`/maintenance-records/${maintenanceId}/finalize`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  openMaintenanceDispute(maintenanceId: string, reason: string, description: string) {
    return apiClient<{ id: string }>(`/maintenance-records/${maintenanceId}/disputes`, {
      method: 'POST',
      body: JSON.stringify({ reason, description, evidenceIds: [] }),
    });
  },

  scheduleMaintenance(vehicleId: string, input: { title: string; dueDate?: string; mileageKm?: number }) {
    return apiClient<{ id: string; vehicleId: string; title: string; dueDate?: string; mileageKm?: number }>('/maintenances', {
      method: 'POST',
      body: JSON.stringify({ vehicleId, ...input, status: 'SCHEDULED' }),
    });
  },
};

import { apiClient } from '../lib/api-client';
import { isExplicitDemoMode } from '../lib/demo-mode';
import { Diagnostic } from '../types/diagnostic';
import { MOCK_DIAGNOSTICS } from './mockAdapters';
import { readDemoScannerRecords, saveDemoScannerRecord } from './demoScannerStore';

type ApiScan = Record<string, any>;

const normalizeScan = (scan: ApiScan): Diagnostic => ({
  id: scan.id,
  vehicleId: scan.vehicleId,
  createdById: scan.authorUserId ?? scan.createdByUserId ?? '',
  source: scan.source === 'WORKSHOP' ? 'WORKSHOP' : scan.source === 'MANUAL' ? 'MANUAL' : 'OBD2',
  status: scan.status,
  mileageKm: scan.mileageKm ?? undefined,
  dtcs: (scan.troubleCodes ?? []).map((code: ApiScan) => ({
    code: code.code,
    status: code.status,
    description: code.description ?? 'No hay descripción disponible.',
    severity: code.severity,
  })),
  payload: scan.rawPayload ?? undefined,
  performedAt: scan.scannedAt,
  scannedAt: scan.scannedAt,
  recordSource: scan.recordSource,
  providerKey: scan.providerKey,
  isSimulated: Boolean(scan.isSimulated),
  physicalConnectionVerified: Boolean(scan.physicalConnectionVerified),
  measurements: scan.measurements ?? [],
  createdAt: scan.createdAt ?? scan.scannedAt,
  updatedAt: scan.updatedAt ?? scan.scannedAt,
});

export const diagnosticService = {
  async saveSimulation(vehicleId: string, scenario: 'healthy' | 'misfire' | 'catalyst' | 'cooling', idempotencyKey: string): Promise<Diagnostic> {
    if (!vehicleId) throw new Error('Selecciona un vehículo de demostración.');
    if (isExplicitDemoMode()) return saveDemoScannerRecord(vehicleId, scenario, idempotencyKey);
    const response = await apiClient<{ diagnostic: ApiScan }>(`/vehicles/${vehicleId}/diagnostics/simulations`, { method: 'POST', body: JSON.stringify({ scenario, idempotencyKey }) });
    return normalizeScan(response.diagnostic);
  },
  async getDiagnostics(vehicleId: string): Promise<Diagnostic[]> {
    if (!vehicleId) throw new Error('Selecciona un vehículo para consultar sus diagnósticos.');
    if (isExplicitDemoMode()) {
      return [...readDemoScannerRecords(), ...MOCK_DIAGNOSTICS]
        .filter((item) => item.vehicleId === vehicleId)
        .map((item) => ({ ...item, isSimulated: true, recordSource: 'SIMULATED', physicalConnectionVerified: false }));
    }

    const response = await apiClient<{ diagnostics: ApiScan[] }>(`/vehicles/${vehicleId}/diagnostics`);
    return response.diagnostics.map(normalizeScan);
  },

  async getDiagnostic(scanId: string): Promise<Diagnostic> {
    if (isExplicitDemoMode()) {
      const scan = [...readDemoScannerRecords(), ...MOCK_DIAGNOSTICS].find((item) => item.id === scanId);
      if (!scan) throw new Error('El diagnóstico de demostración no está disponible.');
      return { ...scan, isSimulated: true, recordSource: 'SIMULATED', physicalConnectionVerified: false };
    }
    const response = await apiClient<{ diagnostic: ApiScan }>(`/diagnostics/${scanId}`);
    return normalizeScan(response.diagnostic);
  },

  async explain(vehicleId: string, scanId?: string) {
    return apiClient<{
      provider: string;
      fallbackUsed: boolean;
      simulatedDataIncluded: boolean;
      response: { summary: string; findings: Array<{ severity: string; title: string; message: string }>; recommendations: string[] };
      supportingRecords: Array<{ entityType: string; id: string; label: string; isSimulated?: boolean }>;
      limitations: string[];
    }>(`/assistant/vehicles/${vehicleId}/diagnostic-explanation`, {
      params: scanId ? { scanId } : undefined,
    });
  },
};

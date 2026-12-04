import { apiClient } from '../lib/api-client';
import { isExplicitDemoMode } from '../lib/demo-mode';
import { MOCK_DIAGNOSTICS, MOCK_VEHICLES, MOCK_WORKSHOPS } from './mockAdapters';
import { readDemoScannerRecords } from './demoScannerStore';
import { vehicleService } from './vehicleService';
import { workOrderService } from './workOrderService';

export type DiagnosticShare = { id: string; diagnosticId: string; workshopId: string; workshopName: string; grantedAt: string };
export type ScannerWorkshop = { id: string; name: string };
export type DiagnosticObservation = { id: string; shareId: string; description: string; createdAt: string; workshopName: string; authorName: string; workOrderId: string | null; workOrderReference: string | null };
export type SharedDiagnosticReport = {
  shareId: string; workshopId: string; workshopName: string; grantedAt: string;
  observations: DiagnosticObservation[];
  diagnostic: {
    id: string; vehicleId: string; scannedAt: string; status: string; isSimulated: boolean; recordSource: string;
    physicalConnectionVerified: boolean; vehicle: { make: string; model: string; year: number; isSimulated: boolean };
    troubleCodes: Array<{ code: string; status: string; severity: string; description: string | null }>;
    measurements: Array<{ metric: string; label: string | null; normalizedValue: number | string | null; rawValue: string | null; unit: string | null; capturedAt: string }>;
  };
};

const DEMO_KEY = 'engrain_demo_diagnostic_shares';
const DEMO_NOTES_KEY = 'engrain_demo_diagnostic_observations';
type DemoShare = DiagnosticShare & { revokedAt?: string | null };
type DemoObservation = DiagnosticObservation & { idempotencyKey: string };
const demoRole = () => {
  try { return (JSON.parse(localStorage.getItem('engrain_demo_user') ?? '{}') as { role?: string }).role; }
  catch { return undefined; }
};
const requireDemoRole = (roles: string[]) => {
  if (!roles.includes(demoRole() ?? '')) throw new Error('Esta acción no está disponible para el perfil de demostración actual.');
};
const demoShares = (): DemoShare[] => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(DEMO_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((item): item is DemoShare => Boolean(item && typeof item.id === 'string' && typeof item.diagnosticId === 'string' && typeof item.workshopId === 'string' && typeof item.workshopName === 'string' && typeof item.grantedAt === 'string')) : [];
  } catch { return []; }
};
const saveDemoShares = (shares: DemoShare[]) => localStorage.setItem(DEMO_KEY, JSON.stringify(shares));
const demoObservations = (): DemoObservation[] => {
  try { const value: unknown = JSON.parse(localStorage.getItem(DEMO_NOTES_KEY) ?? '[]'); return Array.isArray(value) ? value.filter((item): item is DemoObservation => Boolean(item && typeof item.id === 'string' && typeof item.shareId === 'string' && typeof item.description === 'string')) : []; }
  catch { return []; }
};

export const diagnosticShareService = {
  async workshops(): Promise<ScannerWorkshop[]> {
    if (isExplicitDemoMode()) return MOCK_WORKSHOPS.map(({ id, name }) => ({ id, name: `${name} (demo)` }));
    return (await apiClient<{ workshops: ScannerWorkshop[] }>('/diagnostics/workshop-directory')).workshops;
  },

  async list(diagnosticId: string): Promise<DiagnosticShare[]> {
    if (isExplicitDemoMode()) { requireDemoRole(['OWNER']); return demoShares().filter((share) => share.diagnosticId === diagnosticId && !share.revokedAt); }
    return (await apiClient<{ shares: DiagnosticShare[] }>(`/diagnostics/${diagnosticId}/shares`)).shares;
  },

  async grant(diagnosticId: string, workshopId: string): Promise<DiagnosticShare> {
    if (isExplicitDemoMode()) {
      requireDemoRole(['OWNER']);
      const diagnostic = [...readDemoScannerRecords(), ...MOCK_DIAGNOSTICS].find((item) => item.id === diagnosticId);
      const workshop = MOCK_WORKSHOPS.find((item) => item.id === workshopId);
      if (!diagnostic || !workshop) throw new Error('El diagnóstico o el taller de demostración no están disponibles.');
      const previous = demoShares();
      const existing = previous.find((item) => item.diagnosticId === diagnosticId && item.workshopId === workshopId);
      const share = { id: existing?.id ?? `demo-${crypto.randomUUID()}`, diagnosticId, workshopId, workshopName: `${workshop.name} (demo)`, grantedAt: new Date().toISOString(), revokedAt: null };
      saveDemoShares([...previous.filter((item) => item.id !== share.id), share]);
      return share;
    }
    return (await apiClient<{ share: DiagnosticShare }>(`/diagnostics/${diagnosticId}/shares`, { method: 'POST', body: JSON.stringify({ workshopId }) })).share;
  },

  async revoke(diagnosticId: string, shareId: string): Promise<void> {
    if (isExplicitDemoMode()) {
      requireDemoRole(['OWNER']);
      saveDemoShares(demoShares().map((item) => item.id === shareId && item.diagnosticId === diagnosticId ? { ...item, revokedAt: new Date().toISOString() } : item));
      return;
    }
    await apiClient<void>(`/diagnostics/${diagnosticId}/shares/${shareId}`, { method: 'DELETE' });
  },

  async sharedWithMe(): Promise<SharedDiagnosticReport[]> {
    if (isExplicitDemoMode()) {
      requireDemoRole(['WORKSHOP_ADMIN', 'TECHNICIAN']);
      const vehicles = await vehicleService.getVehicles();
      return demoShares().filter((share) => !share.revokedAt).flatMap((share) => {
        const scan = [...readDemoScannerRecords(), ...MOCK_DIAGNOSTICS].find((item) => item.id === share.diagnosticId);
        const vehicle = [...vehicles, ...MOCK_VEHICLES].find((item) => item.id === scan?.vehicleId);
        if (!scan || !vehicle || !MOCK_WORKSHOPS.some((item) => item.id === share.workshopId)) return [];
        return [{ shareId: share.id, workshopId: share.workshopId, workshopName: share.workshopName, grantedAt: share.grantedAt, observations: demoObservations().filter((note) => note.shareId === share.id),
          diagnostic: { id: scan.id, vehicleId: scan.vehicleId, scannedAt: scan.scannedAt ?? scan.performedAt ?? scan.createdAt, status: scan.status, isSimulated: true, recordSource: 'SIMULATED', physicalConnectionVerified: false,
            vehicle: { make: vehicle.make, model: vehicle.model, year: vehicle.year, isSimulated: true },
            troubleCodes: scan.dtcs.map((code) => ({ code: code.code, status: code.status, severity: code.severity ?? 'INFO', description: code.description })),
            measurements: (scan.measurements ?? []).map((item) => ({ metric: item.metric, label: item.label ?? null, normalizedValue: item.normalizedValue ?? null, rawValue: item.rawValue ?? null, unit: item.unit ?? null, capturedAt: item.capturedAt ?? scan.createdAt })) }
        }];
      });
    }
    return (await apiClient<{ reports: SharedDiagnosticReport[] }>('/diagnostics/shared-with-me')).reports;
  },

  async observations(diagnosticId: string): Promise<DiagnosticObservation[]> {
    if (isExplicitDemoMode()) {
      requireDemoRole(['OWNER']);
      const shareIds = new Set(demoShares().filter((share) => share.diagnosticId === diagnosticId).map((share) => share.id));
      return demoObservations().filter((item) => shareIds.has(item.shareId));
    }
    return (await apiClient<{ observations: DiagnosticObservation[] }>(`/diagnostics/${diagnosticId}/observations`)).observations;
  },

  async addObservation(shareId: string, input: { description: string; idempotencyKey: string; workOrderId?: string }): Promise<void> {
    if (isExplicitDemoMode()) {
      requireDemoRole(['WORKSHOP_ADMIN', 'TECHNICIAN']);
      const share = demoShares().find((item) => item.id === shareId && !item.revokedAt);
      if (!share) throw new Error('El informe compartido no está disponible.');
      const all = demoObservations();
      const previous = all.find((item) => item.shareId === shareId && item.idempotencyKey === input.idempotencyKey);
      if (previous) {
        if (previous.description !== input.description || previous.workOrderId !== (input.workOrderId ?? null)) throw new Error('La solicitud ya se utilizó con otros datos.');
        return;
      }
      let workOrderReference: string | null = null;
      if (input.workOrderId) {
        const scan = [...readDemoScannerRecords(), ...MOCK_DIAGNOSTICS].find((item) => item.id === share.diagnosticId);
        const order = (await workOrderService.getWorkOrders({ vehicleId: scan?.vehicleId })).find((item) => item.id === input.workOrderId && item.workshopId === share.workshopId && item.status !== 'CANCELLED');
        if (!order) throw new Error('La orden no corresponde a este vehículo y taller.');
        workOrderReference = order.id;
      }
      const observation: DemoObservation = { id: `demo-note-${crypto.randomUUID()}`, shareId, description: input.description, idempotencyKey: input.idempotencyKey, createdAt: new Date().toISOString(), workshopName: share.workshopName, authorName: 'Mecánico (demo)', workOrderId: input.workOrderId ?? null, workOrderReference };
      localStorage.setItem(DEMO_NOTES_KEY, JSON.stringify([observation, ...all]));
      return;
    }
    await apiClient(`/diagnostics/shares/${shareId}/observations`, { method: 'POST', body: JSON.stringify(input) });
  }
};

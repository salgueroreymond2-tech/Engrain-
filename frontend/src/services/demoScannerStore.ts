import type { Diagnostic } from '../types/diagnostic';
import { SimulatedScanner } from './scannerSimulator';

const DEMO_SCANS_KEY = 'engrain_demo_scanner_records';
type DemoScan = Diagnostic & { demoRequestKey: string; demoScenario: string };

export const readDemoScannerRecords = (): DemoScan[] => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(DEMO_SCANS_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((item): item is DemoScan => Boolean(item && typeof item.id === 'string' && typeof item.vehicleId === 'string' && item.isSimulated === true && item.recordSource === 'SIMULATED' && Array.isArray(item.dtcs))) : [];
  } catch { return []; }
};

export const saveDemoScannerRecord = (vehicleId: string, scenario: 'healthy' | 'misfire' | 'catalyst' | 'cooling', requestKey: string): Diagnostic => {
  const existing = readDemoScannerRecords();
  const previous = existing.find((item) => item.vehicleId === vehicleId && item.demoRequestKey === requestKey);
  if (previous) {
    if (previous.demoScenario !== scenario) throw new Error('Esta solicitud ya se utilizó para otro escenario.');
    return previous;
  }
  const simulator = new SimulatedScanner();
  simulator.connect();
  const snapshot = simulator.read(scenario);
  const scan: DemoScan = {
    id: `demo-scan-${requestKey}`, vehicleId, createdById: 'usr-owner-demo', source: 'OBD2', status: 'SUCCESS',
    dtcs: snapshot.dtcs.map((code) => ({ code, status: 'PENDING', description: 'Código de ejemplo generado por el simulador.', severity: 'LOW' })),
    scannedAt: snapshot.capturedAt, performedAt: snapshot.capturedAt, createdAt: snapshot.capturedAt, updatedAt: snapshot.capturedAt,
    isSimulated: true, recordSource: 'SIMULATED', providerKey: 'browser-demo', physicalConnectionVerified: false, demoRequestKey: requestKey, demoScenario: scenario,
    measurements: snapshot.readings.map((item) => ({ metric: item.metric, label: item.label, normalizedValue: item.value ?? undefined, rawValue: item.value === null ? undefined : String(item.value), unit: item.unit, capturedAt: item.capturedAt }))
  };
  localStorage.setItem(DEMO_SCANS_KEY, JSON.stringify([scan, ...existing]));
  return scan;
};

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setExplicitDemoMode } from '../lib/demo-mode';
import { diagnosticService } from './diagnosticService';

describe('diagnosticService', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('loads scans only through the selected vehicle history endpoint and normalizes provenance', async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(new Response(JSON.stringify({
      success: true,
      data: { diagnostics: [{
        id: 'scan-1', vehicleId: 'vehicle-1', source: 'OBD2', status: 'PARTIAL', scannedAt: '2026-11-22T12:00:00.000Z',
        isSimulated: true, physicalConnectionVerified: false, recordSource: 'SIMULATED',
        troubleCodes: [{ code: 'P0420', status: 'CONFIRMED', severity: 'WARNING', description: 'Posible eficiencia del catalizador.' }],
      }] },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));

    const [scan] = await diagnosticService.getDiagnostics('vehicle-1');

    expect(String(fetchMock.mock.calls[0][0])).toContain('/vehicles/vehicle-1/diagnostics');
    expect(scan).toMatchObject({ isSimulated: true, physicalConnectionVerified: false, recordSource: 'SIMULATED' });
    expect(scan.dtcs[0]).toMatchObject({ code: 'P0420', status: 'CONFIRMED' });
  });

  it('marks local fixtures as simulated only in explicit demo mode', async () => {
    setExplicitDemoMode(true);
    const [scan] = await diagnosticService.getDiagnostics('veh-001');
    expect(scan.isSimulated).toBe(true);
    expect(scan.recordSource).toBe('SIMULATED');
  });

  it('saves an idempotent simulated reading locally without calling the backend', async () => {
    setExplicitDemoMode(true);
    const first = await diagnosticService.saveSimulation('veh-001', 'misfire', 'demo-request-1');
    const retry = await diagnosticService.saveSimulation('veh-001', 'misfire', 'demo-request-1');
    expect(first).toMatchObject({ isSimulated: true, physicalConnectionVerified: false, recordSource: 'SIMULATED' });
    expect(retry.id).toBe(first.id);
    expect((await diagnosticService.getDiagnostics('veh-001')).filter((scan) => scan.id === first.id)).toHaveLength(1);
    await expect(diagnosticService.saveSimulation('veh-001', 'cooling', 'demo-request-1')).rejects.toThrow('otro escenario');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('refuses a list request without a vehicle id', async () => {
    await expect(diagnosticService.getDiagnostics('')).rejects.toThrow('Selecciona un vehículo');
    expect(fetch).not.toHaveBeenCalled();
  });
});

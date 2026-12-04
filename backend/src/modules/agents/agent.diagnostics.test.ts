import { beforeEach, describe, expect, it, vi } from 'vitest';
const { findMany, count, findVehicle, accessFor, findByCodes } = vi.hoisted(() => ({ findMany: vi.fn(), count: vi.fn(), findVehicle: vi.fn(), accessFor: vi.fn(), findByCodes: vi.fn() }));
vi.mock('../../lib/prisma', () => ({ prisma: { diagnosticScan: { findMany, count }, vehicle: { findUnique: findVehicle } } }));
vi.mock('../vehicles/vehicle.service', () => ({ vehicleService: { accessFor } }));
vi.mock('../ai/diagnostic-catalog.service', () => ({ diagnosticCatalogService: { findByCodes } }));
import { getAuthorizedDiagnostics } from './agent.diagnostics';

describe('Consulta de diagnósticos AG-03', () => {
  beforeEach(() => { vi.resetAllMocks(); accessFor.mockResolvedValue('VIEW'); findVehicle.mockResolvedValue({ isSimulated: false }); });
  it('limita consultas y excluye escaneos y fichas simulados', async () => {
    findMany.mockResolvedValue([{ id: 'real', scannedAt: new Date('2026-11-24T00:00:00Z'), status: 'SUCCESS', physicalConnectionVerified: false, troubleCodes: [{ code: 'P0420', severity: 'WARNING', status: 'ACTIVE' }] }]);
    count.mockResolvedValueOnce(1).mockResolvedValueOnce(2);
    findByCodes.mockResolvedValue([{ code: 'P0420', title: 'Ficha demo', isDemo: true }]);
    const result = await getAuthorizedDiagnostics('vehicle-1', { id: 'user-1', role: 'VEHICLE_OWNER' });
    expect(accessFor).toHaveBeenCalledOnce();
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ isSimulated: false, recordSource: { not: 'SIMULATED' } }), take: 12 }));
    expect(result).toMatchObject({ excludedSimulated: 2, scans: [{ id: 'real', troubleCodes: [{ code: 'P0420', catalog: null }] }] });
  });
  it('no consulta datos cuando el vehículo no está autorizado', async () => {
    accessFor.mockRejectedValue(new Error('sin acceso'));
    await expect(getAuthorizedDiagnostics('vehicle-1', { id: 'user-1', role: 'VEHICLE_OWNER' })).rejects.toThrow('sin acceso');
    expect(findMany).not.toHaveBeenCalled();
  });
  it('no presenta datos de un vehículo simulado como resultado real', async () => {
    findVehicle.mockResolvedValue({ isSimulated: true });
    const result = await getAuthorizedDiagnostics('vehicle-demo', { id: 'user-1', role: 'VEHICLE_OWNER' });
    expect(result).toMatchObject({ isSimulated: true, scans: [] });
    expect(findMany).not.toHaveBeenCalled();
  });
});

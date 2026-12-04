import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ access: vi.fn(), vehicle: vi.fn(), schedules: vi.fn() }));
vi.mock('../../lib/prisma', () => ({ prisma: { vehicle: { findUnique: mocks.vehicle }, maintenanceSchedule: { findMany: mocks.schedules } } }));
vi.mock('../vehicles/vehicle.service', () => ({ vehicleService: { accessFor: mocks.access } }));
import { getAuthorizedSchedules } from './agent.schedules';

const actor = { id: 'owner', role: 'VEHICLE_OWNER' as const };
describe('Consulta de programaciones AG-04', () => {
  beforeEach(() => { vi.resetAllMocks(); mocks.access.mockResolvedValue('OWNER'); mocks.vehicle.mockResolvedValue({ isSimulated: false }); });

  it('devuelve las programaciones guardadas y limita el resultado', async () => {
    mocks.schedules.mockResolvedValue(Array.from({ length: 201 }, (_, index) => ({ id: `s${index}`, title: 'Servicio declarado', nextDueAt: null, nextDueMileageKm: 50000, status: 'ACTIVE' })));
    const result = await getAuthorizedSchedules('vehicle', actor);
    expect(result.schedules).toHaveLength(200);
    expect(result).toMatchObject({ truncated: true, isSimulated: false });
    expect(result.schedules[0]).toMatchObject({ mileageKm: 50000, scheduleStatus: 'ACTIVE' });
  });

  it('rechaza acceso no autorizado antes de consultar programaciones', async () => {
    mocks.access.mockRejectedValue(new Error('sin acceso'));
    await expect(getAuthorizedSchedules('vehicle', actor)).rejects.toThrow('sin acceso');
    expect(mocks.vehicle).not.toHaveBeenCalled();
    expect(mocks.schedules).not.toHaveBeenCalled();
  });

  it('identifica los datos de un vehículo simulado', async () => {
    mocks.vehicle.mockResolvedValue({ isSimulated: true });
    mocks.schedules.mockResolvedValue([]);
    expect(await getAuthorizedSchedules('vehicle', actor)).toMatchObject({ isSimulated: true, schedules: [] });
  });
});

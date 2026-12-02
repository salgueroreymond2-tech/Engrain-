import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MaintenancePlanningAgent } from './MaintenancePlanningAgent';
import type { Vehicle } from '../../types/vehicle';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../../lib/api-client', () => ({ apiClient: request }));
const vehicles = [{ id: 'vehicle-1', year: 2020, make: 'Marca', model: 'Modelo' }] as Vehicle[];

describe('Planificación de mantenimiento', () => {
  beforeEach(() => { vi.resetAllMocks(); });
  it('consulta la agenda y sólo guarda tras confirmación humana', async () => {
    request.mockResolvedValueOnce({ isSimulated: false, data: { schedules: [], truncated: false } }).mockResolvedValueOnce({ id: 'schedule-1', title: 'Cambio de aceite', recordType: 'MAINTENANCE_SCHEDULE', mileageKm: 50000, scheduleStatus: 'ACTIVE' });
    const user = userEvent.setup();
    render(<MaintenancePlanningAgent vehicles={vehicles} demo={false} />);
    await user.selectOptions(screen.getByLabelText('Vehículo para mantenimiento'), 'vehicle-1');
    await screen.findByText('No hay programaciones guardadas para este vehículo.');
    expect(request).toHaveBeenCalledWith('/ai/agents/AG-04/execute', expect.objectContaining({ method: 'POST', body: JSON.stringify({ vehicleId: 'vehicle-1' }) }));
    await user.type(screen.getByLabelText('Servicio a planificar'), 'Cambio de aceite');
    await user.type(screen.getByLabelText('Kilometraje objetivo (opcional)'), '50000');
    await user.click(screen.getByRole('button', { name: 'Revisar programación' }));
    expect(request).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Guardar programación' }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    expect(request).toHaveBeenLastCalledWith('/maintenances', expect.objectContaining({ method: 'POST', body: JSON.stringify({ vehicleId: 'vehicle-1', title: 'Cambio de aceite', mileageKm: 50000, status: 'SCHEDULED' }) }));
    expect(await screen.findByText(/No se enviará ningún recordatorio automático/)).toBeInTheDocument();
  });

  it('no simula éxito si falla la consulta de programaciones', async () => {
    request.mockRejectedValueOnce(new Error('Sin conexión'));
    const user = userEvent.setup();
    render(<MaintenancePlanningAgent vehicles={vehicles} demo={false} />);
    await user.selectOptions(screen.getByLabelText('Vehículo para mantenimiento'), 'vehicle-1');
    expect(await screen.findByRole('alert')).toHaveTextContent('Sin conexión');
    expect(screen.queryByText('No hay programaciones guardadas para este vehículo.')).not.toBeInTheDocument();
  });
});

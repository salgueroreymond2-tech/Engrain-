import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { HistoryConsistencyAgent } from './HistoryConsistencyAgent';
import type { Vehicle } from '../../types/vehicle';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../../lib/api-client', () => ({ apiClient: request }));

describe('AG-05 en el AI Hub', () => {
  it('consulta el vehículo seleccionado y distingue resultados simulados', async () => {
    request.mockResolvedValueOnce({ isSimulated: true, data: { status: 'UNKNOWN_HISTORY', historyAvailability: { message: 'Historial desconocido' }, inconsistencies: [], missingDocumentation: [] }, warnings: ['Sin evidencia suficiente'] });
    const user = userEvent.setup();
    const vehicles = [{ id: 'vehicle-1', year: 2020, make: 'Marca', model: 'Modelo' }] as Vehicle[];
    render(<HistoryConsistencyAgent vehicles={vehicles} demo={false} />);
    await user.selectOptions(screen.getByLabelText('Vehículo para analizar'), 'vehicle-1');
    await user.click(screen.getByRole('button', { name: 'Analizar historial' }));
    expect(await screen.findByText('Historial desconocido')).toBeInTheDocument();
    expect(screen.getByText(/incluye datos de demostración/)).toBeInTheDocument();
    expect(request).toHaveBeenCalledWith('/ai/agents/AG-05/execute', expect.objectContaining({ method: 'POST', body: JSON.stringify({ vehicleId: 'vehicle-1' }) }));
  });
});

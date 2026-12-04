import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { VehicleResearchAgent } from './VehicleResearchAgent';
import type { Vehicle } from '../../types/vehicle';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../../lib/api-client', () => ({ apiClient: request }));
vi.mock('../vehicle-study/VehicleInstitutionalStudyPanel', () => ({
  VehicleInstitutionalStudyPanel: ({ vehicleId }: { vehicleId: string }) => <p>Fuentes para {vehicleId}</p>
}));

describe('Consulta de fuentes vehiculares', () => {
  it('abre el panel real sólo para el vehículo seleccionado', async () => {
    const user = userEvent.setup();
    render(<VehicleResearchAgent demo={false} vehicles={[{ id: 'vehicle-1', year: 2020, make: 'Marca', model: 'Modelo' }] as Vehicle[]} />);
    expect(screen.queryByText('Fuentes para vehicle-1')).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Vehículo para consultar fuentes'), 'vehicle-1');
    expect(screen.getByText('Fuentes para vehicle-1')).toBeInTheDocument();
  });

  it('consulta el estudio guardado y muestra que las instituciones no fueron consultadas', async () => {
    request.mockResolvedValueOnce({ isSimulated: false, data: { available: false }, warnings: ['Esta ejecución no realiza consultas institucionales.'] });
    const user = userEvent.setup();
    render(<VehicleResearchAgent demo={false} vehicles={[{ id: 'vehicle-1', year: 2020, make: 'Marca', model: 'Modelo' }] as Vehicle[]} />);
    await user.selectOptions(screen.getByLabelText('Vehículo para consultar fuentes'), 'vehicle-1');
    await user.click(screen.getByRole('button', { name: 'Revisar estudio guardado' }));
    expect(await screen.findByText('No hay un estudio guardado para este vehículo.')).toBeInTheDocument();
    expect(screen.getByText('Esta ejecución no realiza consultas institucionales.')).toBeInTheDocument();
    expect(request).toHaveBeenCalledWith('/ai/agents/AG-08/execute', expect.objectContaining({ method: 'POST', body: JSON.stringify({ vehicleId: 'vehicle-1' }) }));
  });
});

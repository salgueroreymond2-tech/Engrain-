import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TriageAgent } from './TriageAgent';
import type { Vehicle } from '../../types/vehicle';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../../lib/api-client', () => ({ apiClient: request }));

describe('AG-10', () => {
  it('informa cuando el proveedor no ejecutó una evaluación', async () => {
    request.mockResolvedValueOnce({ evaluation: { execution: { mode: 'unavailable', isSimulated: false }, evaluation: { tipoMantenimiento: 'informacion_insuficiente', nivelUrgencia: null }, policies: { alertaSeguridadVial: false, recommendedAction: null } } });
    const user = userEvent.setup();
    render(<TriageAgent demo={false} role="PROPIETARIO" vehicles={[{ id: 'vehicle-1', year: 2020, make: 'Marca', model: 'Modelo' }] as Vehicle[]} />);
    await user.selectOptions(screen.getByLabelText('Vehículo del reporte'), 'vehicle-1');
    await user.click(screen.getByLabelText('Ruido al frenar'));
    await user.click(screen.getByRole('button', { name: 'Evaluar reporte' }));
    expect(await screen.findByText(/El proveedor no está disponible/)).toBeInTheDocument();
    expect(request).toHaveBeenCalledWith('/triage-vehicular', expect.objectContaining({ method: 'POST', body: expect.stringContaining('PROPIETARIO') }));
  });
});

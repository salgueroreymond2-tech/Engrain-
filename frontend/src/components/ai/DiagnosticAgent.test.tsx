import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DiagnosticAgent } from './DiagnosticAgent';
import type { Vehicle } from '../../types/vehicle';

const { request, getDiagnostics } = vi.hoisted(() => ({ request: vi.fn(), getDiagnostics: vi.fn() }));
vi.mock('../../lib/api-client', () => ({ apiClient: request }));
vi.mock('../../services/diagnosticService', () => ({ diagnosticService: { getDiagnostics } }));

describe('AG-03', () => {
  it('muestra los códigos consultados y la advertencia sobre datos simulados', async () => {
    request.mockResolvedValueOnce({ isSimulated: false, data: { excludedSimulated: 1, scans: [{ id: 'scan-1', scannedAt: '2026-11-24T12:00:00Z', status: 'SUCCESS', physicalConnectionVerified: false, troubleCodes: [{ code: 'P0420', severity: 'WARNING', description: 'Código registrado', catalog: null }] }] }, warnings: ['Requiere revisión profesional'] });
    const user = userEvent.setup();
    render(<DiagnosticAgent demo={false} vehicles={[{ id: 'vehicle-1', year: 2020, make: 'Marca', model: 'Modelo' }] as Vehicle[]} />);
    await user.selectOptions(screen.getByLabelText('Vehículo para diagnóstico'), 'vehicle-1');
    await user.click(screen.getByRole('button', { name: 'Consultar diagnósticos' }));
    expect(await screen.findByText(/P0420/)).toBeInTheDocument();
    expect(screen.getByText(/escaneo\(s\) simulados/)).toBeInTheDocument();
    expect(screen.getByText(/no verificada/)).toBeInTheDocument();
  });

  it('consulta ejemplos locales en modo demo sin llamar al agente remoto', async () => {
    request.mockClear();
    getDiagnostics.mockResolvedValueOnce([{ id: 'demo-scan', createdAt: '2026-11-24T12:00:00Z', status: 'SUCCESS', dtcs: [{ code: 'P0300', description: 'Ejemplo simulado' }] }]);
    const user = userEvent.setup();
    render(<DiagnosticAgent demo vehicles={[{ id: 'vehicle-1', year: 2020, make: 'Marca', model: 'Modelo' }] as Vehicle[]} />);
    await user.selectOptions(screen.getByLabelText('Vehículo para diagnóstico'), 'vehicle-1');
    await user.click(screen.getByRole('button', { name: 'Consultar diagnósticos' }));
    expect(await screen.findByText(/P0300/)).toBeInTheDocument();
    expect(screen.getByText(/los datos mostrados son simulados/)).toBeInTheDocument();
    expect(screen.getByText(/no utiliza un proveedor de IA/)).toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
  });
});

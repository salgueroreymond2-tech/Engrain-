import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkshopAiHubPage } from './WorkshopAiHubPage';

const { request, getVehicles } = vi.hoisted(() => ({ request: vi.fn(), getVehicles: vi.fn() }));
vi.mock('../../lib/api-client', () => ({ apiClient: request }));
vi.mock('../../lib/demo-mode', () => ({ isExplicitDemoMode: () => false }));
vi.mock('../../services/vehicleService', () => ({ vehicleService: { getVehicles } }));

describe('Recepción asistida', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getVehicles.mockResolvedValue([{ id: 'vehicle-1', year: 2020, make: 'Marca', model: 'Modelo' }]);
  });

  it('crea el borrador sólo después de revisar y confirmar', async () => {
    request.mockResolvedValueOnce({ plannedAgents: [] });
    request.mockResolvedValueOnce({ executionId: 'c92da981-55cb-4cc1-8d91-e74b1c04c3ac', draft: { vehicleId: 'vehicle-1', workshopId: 'workshop-1', title: 'Revisión', description: 'Ruido al frenar', status: 'DRAFT' }, classification: { category: 'UNCLASSIFIED', label: 'Sin clasificación sugerida', basis: 'No se reconoció un servicio solicitado.' }, missing: [], warnings: [] });
    request.mockResolvedValueOnce({ id: 'order-1' });
    const user = userEvent.setup();
    render(<MemoryRouter><WorkshopAiHubPage /></MemoryRouter>);
    await screen.findAllByRole('option', { name: /Marca Modelo/ });
    await user.selectOptions(screen.getByLabelText('Vehículo autorizado'), 'vehicle-1');
    await user.type(screen.getByLabelText('Motivo de visita'), 'Ruido al frenar');
    await user.click(screen.getByRole('button', { name: 'Preparar resumen' }));
    await screen.findByText('Revisá antes de crear el borrador');
    expect(request).toHaveBeenCalledTimes(2);
    expect(request.mock.calls[1][0]).toBe('/work-orders/reception-preview');
    await user.click(screen.getByRole('button', { name: 'Confirmar y crear borrador' }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(3));
    expect(request.mock.calls[2][0]).toBe('/work-orders');
    expect(JSON.parse(request.mock.calls[2][1].body)).toMatchObject({ idempotencyKey: 'c92da981-55cb-4cc1-8d91-e74b1c04c3ac', status: 'DRAFT' });
    expect(await screen.findByText(/Se creó el borrador/)).toBeInTheDocument();
  });
});

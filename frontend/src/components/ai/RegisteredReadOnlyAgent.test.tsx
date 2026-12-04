import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { RegisteredReadOnlyAgent } from './RegisteredReadOnlyAgent';
import type { Vehicle } from '../../types/vehicle';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../../lib/api-client', () => ({ apiClient: request }));

describe('Agentes de lectura autorizada', () => {
  it('consulta AG-06 para el vehículo seleccionado y presenta sus limitaciones', async () => {
    request.mockResolvedValueOnce({
      agentId: 'AG-06', provider: 'LOCAL_EVIDENCE', isSimulated: false,
      data: { evidenceCount: 2, byType: { INVOICE: 1, PHOTO: 1 }, byMimeType: { 'application/pdf': 1, 'image/jpeg': 1 }, binaryContentAccessed: false },
      sources: [], warnings: ['Se revisaron solamente metadatos; no se abrió ni interpretó el archivo.']
    });
    const user = userEvent.setup();
    render(<RegisteredReadOnlyAgent agentId="AG-06" demo={false} vehicles={[{ id: 'vehicle-1', year: 2020, make: 'Marca', model: 'Modelo' }] as Vehicle[]} />);
    await user.selectOptions(screen.getByLabelText('Vehículo autorizado'), 'vehicle-1');
    await user.click(screen.getByRole('button', { name: 'Revisar metadatos' }));
    expect(await screen.findByText(/Evidencias registradas:/)).toBeInTheDocument();
    expect(screen.getByText(/Se revisaron solamente metadatos/)).toBeInTheDocument();
    expect(request).toHaveBeenCalledWith('/ai/agents/AG-06/execute', expect.objectContaining({ method: 'POST', body: JSON.stringify({ vehicleId: 'vehicle-1' }) }));
  });

  it('no llama al backend ni inventa resultados en modo demo', async () => {
    request.mockClear();
    render(<RegisteredReadOnlyAgent agentId="AG-12" demo vehicles={[{ id: 'vehicle-1', year: 2020, make: 'Marca', model: 'Modelo' }] as Vehicle[]} />);
    expect(screen.getByText(/no genera resultados simulados/)).toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
  });

  it('presenta la lista informativa de AG-09 sin recomendar la compra', async () => {
    request.mockResolvedValueOnce({
      agentId: 'AG-09', provider: 'LOCAL_EVIDENCE', isSimulated: false,
      data: { historyEventCount: 4, maintenanceRecordCount: 2, diagnosticScanCount: 1, evidenceCount: 3, institutionalSectionsForManualReview: [{ key: 'REGISTRY', status: 'MANUAL_REQUIRED' }] },
      sources: [], warnings: ['No determina si conviene comprar el vehículo.']
    });
    const user = userEvent.setup();
    render(<RegisteredReadOnlyAgent agentId="AG-09" demo={false} vehicles={[{ id: 'vehicle-1', year: 2020, make: 'Marca', model: 'Modelo' }] as Vehicle[]} />);
    await user.selectOptions(screen.getByLabelText('Vehículo autorizado'), 'vehicle-1');
    await user.click(screen.getByRole('button', { name: 'Preparar lista de verificación' }));
    expect(await screen.findByText('REGISTRY · MANUAL_REQUIRED')).toBeInTheDocument();
    expect(screen.getByText(/Eventos de historial/)).toBeInTheDocument();
    expect(screen.getByText(/No determina si conviene comprar/)).toBeInTheDocument();
  });
});

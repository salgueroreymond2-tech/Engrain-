import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { apiClient } = vi.hoisted(() => ({ apiClient: vi.fn() }));
vi.mock('../../lib/api-client', () => ({ apiClient }));

import { GenerativeAgentChat } from './GenerativeAgentChat';

const vehicle = { id: 'vehicle-12345', ownerId: 'owner-1', vin: null, make: 'Toyota', model: 'Corolla', year: 2021, mileageKm: 0, status: 'ACTIVE' as const, dataSource: 'MANUAL' as const, createdAt: '', updatedAt: '' };

describe('GenerativeAgentChat', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiClient.mockImplementation(async (path: string) => {
      if (path === '/ai/agents') return { agents: [{ id: 'vehicle-knowledge-assistant', catalogId: 'AG-02', name: 'Conocimiento vehicular', description: 'Consulta técnica' }] };
      return {
        conversation: { id: 'conversation-1' },
        message: { content: 'La fuente indica una revisión del sistema [S1].', provider: 'DEEPSEEK', model: 'deepseek-flash' },
        agent: { id: 'vehicle-knowledge-assistant', name: 'Conocimiento vehicular' },
        citations: [{ key: 'S1', title: 'Manual indexado', excerpt: 'Revisar el sistema según el manual.', sourceType: 'RAG_CHUNK' }],
        execution: { provider: 'DEEPSEEK', model: 'deepseek-flash', fallbackUsed: false, fallbackReason: null, providerErrorCode: null, usage: { totalTokens: 50 }, latencyMs: 800, governanceLogged: true },
        limitations: ['Usa fuentes Engrain autorizadas.']
      };
    });
  });

  it('sends a selected catalog profile with its authorized vehicle and shows provider plus citations', async () => {
    render(<GenerativeAgentChat context="vehicle" vehicles={[vehicle]} demo={false} />);
    await screen.findByRole('option', { name: /AG-02/ });
    fireEvent.change(screen.getByLabelText('Vehículo autorizado'), { target: { value: vehicle.id } });
    fireEvent.change(screen.getByLabelText('Consulta técnica'), { target: { value: 'Explica el manual de mantenimiento' } });
    fireEvent.click(screen.getByRole('button', { name: 'Consultar agente' }));

    await screen.findByText('Respuesta generativa DeepSeek');
    expect(apiClient).toHaveBeenLastCalledWith('/ai/chat', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ agentId: 'vehicle-knowledge-assistant', question: 'Explica el manual de mantenimiento', vehicleId: vehicle.id })
    }));
    expect(screen.getByText('[S1] Manual indexado')).toBeInTheDocument();
  });

  it('does not call the AI endpoint from explicit demo mode', async () => {
    render(<GenerativeAgentChat context="vehicle" vehicles={[vehicle]} demo />);
    expect(screen.getByText(/no está disponible en modo demostración/i)).toBeInTheDocument();
    await waitFor(() => expect(apiClient).not.toHaveBeenCalled());
  });
});

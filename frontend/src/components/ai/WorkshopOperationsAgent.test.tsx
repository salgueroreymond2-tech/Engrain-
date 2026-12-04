import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { WorkshopOperationsAgent } from './WorkshopOperationsAgent';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../../lib/api-client', () => ({ apiClient: request }));

describe('AG-07 operaciones del taller', () => {
  it('carga la membresía y consulta el resumen de órdenes dentro de esa organización', async () => {
    request.mockResolvedValueOnce({ memberships: [{ organization: { id: 'workshop-1', name: 'Taller Norte', type: 'WORKSHOP' } }] });
    request.mockResolvedValueOnce({ organization: 'Taller Norte', count: 2, sampleCount: 2, truncated: false, openCount: 1, overdueReviewCount: 1, orders: [{ id: 'order-1', reference: 'OT-001', title: 'Revisión', status: 'IN_PROGRESS', openedAt: '2026-12-01T00:00:00.000Z', ageDays: 8, overdueForReview: true }] });
    const user = userEvent.setup();
    render(<WorkshopOperationsAgent demo={false} />);
    await user.click(await screen.findByRole('button', { name: 'Consultar órdenes del taller' }));
    expect(screen.getAllByText('Taller Norte')).toHaveLength(2);
    expect(screen.getByText(/más de 7 días/i)).toBeInTheDocument();
    expect(request).toHaveBeenLastCalledWith('/ai/agents/AG-07/execute', { method: 'POST', body: JSON.stringify({ organizationId: 'workshop-1' }) });
  });

  it('no consulta organizaciones ni genera resultados en modo demo', () => {
    request.mockClear();
    render(<WorkshopOperationsAgent demo />);
    expect(screen.getByText(/no genera resultados simulados/)).toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
  });
});

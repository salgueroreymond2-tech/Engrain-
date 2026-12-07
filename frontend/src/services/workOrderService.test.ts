import { beforeEach, describe, expect, it, vi } from 'vitest';

const { apiClient } = vi.hoisted(() => ({ apiClient: vi.fn() }));
vi.mock('../lib/api-client', () => ({ apiClient }));
vi.mock('../lib/demo-mode', () => ({ isExplicitDemoMode: () => false }));

import { workOrderService } from './workOrderService';

describe('workOrderService real API writes', () => {
  beforeEach(() => vi.clearAllMocks());

  it('sends supported work order items to the mounted PATCH endpoint', async () => {
    apiClient.mockResolvedValue({ id: 'order-1', items: [{ id: 'c1234567890123456789012345', type: 'PART', description: 'Filtro', quantity: 2, unitPrice: 1250, totalPrice: 2500 }] });
    const item = { id: 'item-local-1', type: 'PART' as const, description: 'Filtro', quantity: 2, unitPrice: 1250, totalPrice: 2500, status: 'REQUESTED' as const };

    await workOrderService.updateWorkOrder('order-1', { items: [item] });

    expect(apiClient).toHaveBeenCalledWith('/work-orders/order-1', {
      method: 'PATCH',
      body: JSON.stringify({ items: [{ type: 'PART', description: 'Filtro', quantity: 2, unitPrice: 1250, completed: undefined, partNumber: undefined, status: 'REQUESTED' }] }),
    });
  });

  it('rejects UI-only budget fields instead of reporting them saved', async () => {
    await expect(workOrderService.updateWorkOrder('order-1', {
      budget: { subtotal: 1, tax: 0, total: 1, status: 'PENDING_APPROVAL' },
    })).rejects.toThrow('La API no permite guardar uno o más de los campos solicitados');
    expect(apiClient).not.toHaveBeenCalled();
  });
});

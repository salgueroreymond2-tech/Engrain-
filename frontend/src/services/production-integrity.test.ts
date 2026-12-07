import { beforeEach, describe, expect, it, vi } from 'vitest';
import { workOrderService } from './workOrderService';
import { workshopService } from './workshopService';
import { evidenceService } from './evidenceService';

const { request, demo } = vi.hoisted(() => ({ request: vi.fn(), demo: vi.fn(() => false) }));
vi.mock('../lib/api-client', () => ({ apiClient: request }));
vi.mock('../lib/demo-mode', () => ({ isExplicitDemoMode: demo }));

describe('separation of explicit demo and server-backed data', () => {
  beforeEach(() => { request.mockReset(); demo.mockReturnValue(false); });

  it('does not turn a workshop network error into mock data', async () => {
    request.mockRejectedValue(new Error('Service unavailable'));
    await expect(workshopService.getWorkshops()).rejects.toThrow('Service unavailable');
  });

  it('does not expose calls to deferred evidence endpoints', () => {
    expect(evidenceService).not.toHaveProperty('createUploadIntent');
    expect(evidenceService).not.toHaveProperty('registerEvidence');
    expect(evidenceService).not.toHaveProperty('deleteEvidence');
  });

  it('persists work order items accepted by the server contract', async () => {
    request.mockResolvedValue({ id: 'order-1', items: [] });
    await workOrderService.updateWorkOrder('order-1', { items: [] });
    expect(request).toHaveBeenCalledWith('/work-orders/order-1', expect.objectContaining({ method: 'PATCH' }));
  });

  it('does not claim unsupported work order fields were saved', async () => {
    await expect(workOrderService.updateWorkOrder('order-1', {
      budget: { subtotal: 1, tax: 0, total: 1, status: 'PENDING_APPROVAL' },
    })).rejects.toThrow('La API no permite guardar uno o más de los campos solicitados');
    expect(request).not.toHaveBeenCalled();
  });

  it('returns only server-confirmed fields when creating a work order', async () => {
    request.mockResolvedValue({ id: 'server-order', title: 'Servicio' });
    const result = await workOrderService.createWorkOrder({ vehicleId: 'vehicle-1', title: 'Servicio', technicianName: 'Ejemplo' });
    expect(result).toEqual({ id: 'server-order', title: 'Servicio' });
    expect(request).toHaveBeenCalledWith('/work-orders', expect.objectContaining({ body: expect.not.stringContaining('technicianName') }));
  });
});

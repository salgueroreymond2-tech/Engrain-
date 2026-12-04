import { beforeEach, describe, expect, it, vi } from 'vitest';
import { workOrderService } from './workOrderService';
import { workshopService } from './workshopService';
import { evidenceService } from './evidenceService';

const { request, demo } = vi.hoisted(() => ({ request: vi.fn(), demo: vi.fn(() => false) }));
vi.mock('../lib/api-client', () => ({ apiClient: request }));
vi.mock('../lib/demo-mode', () => ({ isExplicitDemoMode: demo }));

describe('aislamiento de demostración y datos reales', () => {
  beforeEach(() => { request.mockReset(); demo.mockReturnValue(false); });
  it('no convierte un error de red del taller en datos simulados', async () => {
    request.mockRejectedValue(new Error('Servicio no disponible'));
    await expect(workshopService.getWorkshops()).rejects.toThrow('Servicio no disponible');
  });
  it('no convierte un error de evidencia real en un registro simulado', async () => {
    request.mockRejectedValue(new Error('Servicio no disponible'));
    await expect(evidenceService.registerEvidence({ type: 'PDF', category: 'DOCUMENT', fileName: 'prueba.pdf', mimeType: 'application/pdf', sizeBytes: 20 })).rejects.toThrow('Servicio no disponible');
  });
  it('no afirma haber guardado campos de orden que la API no admite', async () => {
    await expect(workOrderService.updateWorkOrder('order-1', { items: [] })).rejects.toThrow('todavía no está disponible');
    expect(request).not.toHaveBeenCalled();
  });
  it('devuelve sólo los datos confirmados por el servidor al crear una orden', async () => {
    request.mockResolvedValue({ id: 'server-order', title: 'Servicio' });
    const result = await workOrderService.createWorkOrder({ vehicleId: 'vehicle-1', title: 'Servicio', technicianName: 'Ejemplo' });
    expect(result).toEqual({ id: 'server-order', title: 'Servicio' });
    expect(request).toHaveBeenCalledWith('/work-orders', expect.objectContaining({ body: expect.not.stringContaining('technicianName') }));
  });
});

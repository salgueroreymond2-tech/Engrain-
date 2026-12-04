import { describe, expect, it, vi } from 'vitest';
const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../lib/api-client', () => ({ apiClient: request }));
import { assistantService } from './assistantService';

describe('Asistente', () => {
  it('propaga errores de red en vez de inventar un resultado sobre el vehículo', async () => {
    request.mockRejectedValueOnce(new Error('Sin conexión'));
    await expect(assistantService.sendMessage('Revisar diagnóstico')).rejects.toThrow('Sin conexión');
  });
});

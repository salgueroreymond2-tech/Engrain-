import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient, getAuthToken, setAuthToken } from './api-client';

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));

describe('sesión de Android', () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); setAuthToken(null); });
  it('mantiene el token en memoria y elimina copias web', () => {
    localStorage.setItem('engrain_token', 'old');
    setAuthToken('test-token');
    expect(getAuthToken()).toBe('test-token');
    expect(localStorage.getItem('engrain_token')).toBeNull();
    expect(sessionStorage.getItem('engrain_token')).toBeNull();
    setAuthToken(null);
    expect(getAuthToken()).toBeNull();
  });
  it('no realiza peticiones nativas si falta una API HTTPS configurada', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    await expect(apiClient('/auth/me')).rejects.toMatchObject({ code: 'API_NOT_CONFIGURED' });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

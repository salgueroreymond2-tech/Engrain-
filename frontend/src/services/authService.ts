import { apiClient, setAuthToken } from '../lib/api-client';
import { AuthResponseData, LoginCredentials, RegisterCredentials, User } from '../types/auth';

const normalizeUser = (user: AuthResponseData['user']): AuthResponseData['user'] => ({
  ...user,
  role: ({ VEHICLE_OWNER: 'OWNER', MECHANIC: 'TECHNICIAN', DEALERSHIP_ADMIN: 'DEALER_ADMIN', SUPER_ADMIN: 'PLATFORM_ADMIN' } as Record<string, User['role']>)[user.role] ?? user.role,
});

export const authService = {
  async login(credentials: LoginCredentials): Promise<AuthResponseData> {
    const data = await apiClient<AuthResponseData>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
    setAuthToken(data.accessToken);
    return { ...data, user: normalizeUser(data.user) };
  },

  async register(credentials: RegisterCredentials): Promise<AuthResponseData> {
    const { role, ...account } = credentials;
    const data = await apiClient<AuthResponseData>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ ...account, role: role === 'WORKSHOP_ADMIN' ? 'WORKSHOP_ADMIN' : 'VEHICLE_OWNER' }),
    });
    setAuthToken(data.accessToken);
    return { ...data, user: normalizeUser(data.user) };
  },

  async getMe(): Promise<{ user: User }> {
    const data = await apiClient<{ user: User }>('/auth/me', {
      method: 'GET',
    });
    return { user: normalizeUser(data.user) };
  },

  async revokeCurrentSession(): Promise<void> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5_000);
    try { await apiClient<void>('/auth/logout', { method: 'POST', signal: controller.signal }); }
    finally { clearTimeout(timeout); }
  },

  logout(): void {
    setAuthToken(null);
  },
};

import { beforeEach, describe, expect, it, vi } from 'vitest';

const { apiClient, isDemo } = vi.hoisted(() => ({ apiClient: vi.fn(), isDemo: vi.fn(() => false) }));
vi.mock('../lib/api-client', () => ({ apiClient }));
vi.mock('../lib/demo-mode', () => ({ isExplicitDemoMode: isDemo }));

import { workshopService } from './workshopService';

describe('workshopService server-backed settings', () => {
  beforeEach(() => { vi.clearAllMocks(); isDemo.mockReturnValue(false); });

  it('reads only the signed-in user workshop collection endpoint', async () => {
    apiClient.mockResolvedValue([]);
    await workshopService.getWorkshops();
    expect(apiClient).toHaveBeenCalledWith('/workshops');
  });

  it('patches only the supported workshop profile fields', async () => {
    apiClient.mockResolvedValue({ id: 'workshop-1', name: 'Nuevo nombre' });
    await workshopService.updateWorkshop('workshop-1', { name: 'Nuevo nombre', taxId: null, phone: null, address: null });
    expect(apiClient).toHaveBeenCalledWith('/workshops/workshop-1', {
      method: 'PATCH', body: JSON.stringify({ name: 'Nuevo nombre', taxId: null, phone: null, address: null }),
    });
  });

  it('loads members and adds an existing mechanic by email only', async () => {
    apiClient.mockResolvedValueOnce([]).mockResolvedValueOnce({ id: 'member-1' });
    await workshopService.getMembers('workshop-1');
    await workshopService.addMember('workshop-1', { email: 'mechanic@example.test' });
    expect(apiClient).toHaveBeenNthCalledWith(1, '/workshops/workshop-1/members');
    expect(apiClient).toHaveBeenNthCalledWith(2, '/workshops/workshop-1/members', {
      method: 'POST', body: JSON.stringify({ email: 'mechanic@example.test' }),
    });
  });

  it('does not call the real API when explicit demo mode is active', async () => {
    isDemo.mockReturnValue(true);
    await workshopService.getWorkshops();
    expect(apiClient).not.toHaveBeenCalled();
  });
});

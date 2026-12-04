import { apiClient } from '../lib/api-client';

export interface EngrainNotification {
  id: string;
  type: string;
  title: string;
  body?: string | null;
  data?: Record<string, unknown> | null;
  readAt?: string | null;
  createdAt: string;
  vehicleId?: string | null;
}

export const notificationService = {
  list: () => apiClient<EngrainNotification[]>('/notifications'),
  markRead: (id: string) => apiClient(`/notifications/${id}/read`, { method: 'PATCH' }),
};

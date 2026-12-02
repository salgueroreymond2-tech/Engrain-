import { apiClient } from '../lib/api-client';
import { AssistantResponse } from '../types/ai';

export const assistantService = {
  async sendMessage(content: string, vehicleId?: string, conversationId?: string): Promise<AssistantResponse> {
    return apiClient<AssistantResponse>('/assistant/messages', {
      method: 'POST',
      body: JSON.stringify({ content, vehicleId, conversationId }),
    });
  },
};

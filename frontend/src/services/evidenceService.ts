import { apiClient } from '../lib/api-client';
import { isExplicitDemoMode } from '../lib/demo-mode';
import { EvidenceItem } from '../types/evidence';

export const evidenceService = {
  async uploadWorkOrderEvidence(workOrderId: string, file: File, input: { category: string; description?: string; workOrderItemId?: string }): Promise<EvidenceItem> {
    if (isExplicitDemoMode()) throw new Error('La demostración no carga evidencias en el servidor.');
    return apiClient<EvidenceItem>(`/work-orders/${workOrderId}/evidences`, {
      method: 'POST',
      body: file,
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-File-Mime-Type': file.type,
        'X-File-Name': btoa(unescape(encodeURIComponent(file.name))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, ''),
        'X-Evidence-Category': input.category,
        ...(input.workOrderItemId ? { 'X-Work-Order-Item-Id': input.workOrderItemId } : {}),
        ...(input.description ? { 'X-Evidence-Description': btoa(unescape(encodeURIComponent(input.description))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '') } : {}),
      },
    });
  },

  async getPrivateLink(id: string): Promise<{ url: string; expiresAt: string }> {
    if (isExplicitDemoMode()) throw new Error('Los enlaces privados de evidencia no están disponibles en demostración.');
    return apiClient<{ url: string; expiresAt: string }>(`/evidences/${id}/link`);
  },
};

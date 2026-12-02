import { apiClient } from '../lib/api-client';
import { isExplicitDemoMode } from '../lib/demo-mode';
import { EvidenceItem, UploadIntentInput, UploadIntentResponse } from '../types/evidence';

export const evidenceService = {
  async createUploadIntent(input: UploadIntentInput): Promise<UploadIntentResponse> {
    if (isExplicitDemoMode()) throw new Error('La demostración no sube archivos a almacenamiento real.');
    return apiClient<UploadIntentResponse>('/evidences/upload-intents', { method: 'POST', body: JSON.stringify(input) });
  },
  async registerEvidence(evidence: Omit<EvidenceItem, 'id' | 'createdAt'>): Promise<EvidenceItem> {
    if (isExplicitDemoMode()) return { ...evidence, id: `demo-evidence-${crypto.randomUUID()}`, createdAt: new Date().toISOString(), _isDemo: true };
    return apiClient<EvidenceItem>('/evidences', { method: 'POST', body: JSON.stringify(evidence) });
  },
  async deleteEvidence(id: string): Promise<void> {
    if (isExplicitDemoMode()) throw new Error('La eliminación de evidencias no está disponible en la demostración.');
    return apiClient<void>(`/evidences/${id}`, { method: 'DELETE' });
  },
};

import { apiClient, apiClientBlob } from '../lib/api-client';

export type PrivacyDocument = {
  id: string;
  type: 'PRIVACY_POLICY' | 'TERMS' | 'NOTICE';
  version: string;
  title: string;
  content: string;
  contentSha256: string;
  effectiveAt: string;
  publishedAt: string;
};

export type PrivacyRequest = {
  id: string;
  type: 'ACCESS' | 'RECTIFICATION' | 'DELETION';
  status: string;
  scope: string;
  description: string;
  requestedCorrection?: string | null;
  identityVerifiedAt?: string | null;
  resolutionReason?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PrivacyConsent = {
  id: string;
  purpose: 'MARKETING_EMAILS' | 'PRODUCT_ANALYTICS';
  status: 'GRANTED' | 'REVOKED';
  method: string;
  grantedAt?: string | null;
  revokedAt?: string | null;
  createdAt: string;
  document?: { id: string; version: string; title: string } | null;
};

export type PrivacyDocumentAdmin = Omit<PrivacyDocument, 'effectiveAt' | 'publishedAt'> & { status: 'DRAFT' | 'PUBLISHED' | 'RETIRED'; effectiveAt?: string | null; publishedAt?: string | null; publishedByUserId?: string | null; createdAt: string };

export const privacyService = {
  documents: () => apiClient<{ documents: PrivacyDocument[] }>('/privacy/documents'),
  consents: () => apiClient<{ consents: PrivacyConsent[] }>('/privacy/me/consents'),
  requests: () => apiClient<{ requests: PrivacyRequest[] }>('/privacy/me/requests'),
  exportData: (id: string) => apiClientBlob(`/privacy/me/requests/${encodeURIComponent(id)}/export`),
  acknowledgeExport: (id: string) => apiClient<{ request: { id: string; status: string } }>(`/privacy/me/requests/${encodeURIComponent(id)}/acknowledge-export`, { method: 'POST', body: JSON.stringify({ downloaded: true }) }),
  createRequest: (body: { type: PrivacyRequest['type']; scope: string; description: string; requestedCorrection?: string; password: string; confirmation?: string }) =>
    apiClient<{ request: PrivacyRequest }>('/privacy/me/requests', { method: 'POST', body: JSON.stringify(body) }),
  setConsent: (body: { purpose: PrivacyConsent['purpose']; documentId: string; granted: boolean }) =>
    apiClient<{ consent: PrivacyConsent }>('/privacy/me/consents', { method: 'POST', body: JSON.stringify(body) }),
  adminRequests: (limit = 50) => apiClient<{ requests: Array<PrivacyRequest & { subject: { id: string; name: string; email: string } | null }>; counts: Record<string, number> }>(`/privacy/admin/requests?limit=${limit}`),
  deletionImpact: (id: string) => apiClient<{ impact: { mode: 'DRY_RUN'; changesApplied: false; generatedAt: string; counts: Record<string, number>; unresolvedCategories: string[] } }>(`/privacy/admin/requests/${encodeURIComponent(id)}/deletion-impact`),
  adminDocuments: () => apiClient<{ documents: PrivacyDocumentAdmin[] }>('/privacy/admin/documents'),
  createDraft: (body: { type: PrivacyDocument['type']; version: string; title: string; content: string; effectiveAt: string }) =>
    apiClient<{ document: PrivacyDocumentAdmin }>('/privacy/admin/documents', { method: 'POST', body: JSON.stringify(body) }),
  discardDraft: (id: string) =>
    apiClient<{ id: string; discarded: true }>(`/privacy/admin/documents/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  publishDocument: (id: string, body: { legalReviewConfirmed: true; rationale: string }) =>
    apiClient<{ document: PrivacyDocument }>('/privacy/admin/documents/' + encodeURIComponent(id) + '/publish', { method: 'POST', body: JSON.stringify(body) }),
  reviewRequest: (id: string, body: { status: 'APPROVED' | 'REJECTED'; rationale: string }) =>
    apiClient<{ request: PrivacyRequest }>(`/privacy/admin/requests/${encodeURIComponent(id)}/review`, { method: 'POST', body: JSON.stringify(body) }),
};

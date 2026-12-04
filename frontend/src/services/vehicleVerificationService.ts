import { apiClient } from '../lib/api-client';

export type VerificationItem = {
  key: string;
  label: string;
  status: 'REVIEWED' | 'WORKSHOP_RECORDED' | 'OWNER_DECLARED' | 'INSUFFICIENT_EVIDENCE' | 'NOT_REVIEWED' | 'INCONSISTENT';
  method: 'DOCUMENT' | 'VISUAL' | 'SYSTEM_RECORD' | 'OBD2_READ' | 'OWNER_DECLARATION' | 'NOT_APPLICABLE';
  note?: string;
  evidenceIds: string[];
};

export type VerificationCertificate = {
  id: string; seriesId: string; version: number; status: 'DRAFT' | 'PENDING_REVIEW' | 'ISSUED' | 'REVOKED' | 'SUPERSEDED';
  inspectedAt?: string | null; createdAt: string; reviewedAt?: string | null; issuedAt?: string | null; revokedAt?: string | null;
  findings?: string | null; limitations?: string | null; checklist: VerificationItem[]; workOrderId?: string | null;
  snapshotHash?: string | null; validationUrl?: string;
};

export type VerificationWorkspace = {
  vehicle: { id: string; vin: string; plate: string | null; make: string; model: string; year: number; mileageKm: number; isSimulated: boolean };
  workshop: { id: string; name: string; address: string | null };
  role: 'WORKSHOP_ADMIN' | 'MECHANIC';
  maintenance: Array<{ id: string; title: string; status: string; source: string; identityStatus: string; evidenceStatus: string; isSimulated: boolean; performedAt: string | null; mileageKm: number | null; workshopName: string; procedures: Array<{ name: string }>; parts: Array<{ name: string; quantity: number }>; evidence: Array<{ id: string; fileName: string; type: string; sha256: string; createdAt: string }> }>;
  workOrders: Array<{ id: string; reference: string; title: string; status: string; createdAt: string }>;
  diagnostics: Array<{ id: string; source: string; providerKey: string; status: string; scannedAt: string; isSimulated: boolean; physicalConnectionVerified: boolean; mileageKm: number | null; troubleCodes: Array<{ code: string; severity: string; status: string }> }>;
  evidence: Array<{ id: string; type: string; fileName: string; sha256: string; createdAt: string }>;
  certificates: VerificationCertificate[];
};

export const vehicleVerificationService = {
  workspace: (vehicleId: string) => apiClient<VerificationWorkspace>(`/vehicle-verifications/vehicles/${vehicleId}/workspace`),
  list: async (vehicleId: string) => (await apiClient<{ certificates: VerificationCertificate[] }>(`/vehicle-verifications/vehicles/${vehicleId}`)).certificates,
  create: async (vehicleId: string, input: { workOrderId?: string; inspectedAt?: string; findings?: string; limitations?: string; checklist: VerificationItem[] }) => (await apiClient<{ certificate: VerificationCertificate }>(`/vehicle-verifications/vehicles/${vehicleId}`, { method: 'POST', body: JSON.stringify(input) })).certificate,
  update: async (id: string, input: Partial<{ inspectedAt: string; findings: string; limitations: string; checklist: VerificationItem[] }>) => (await apiClient<{ certificate: VerificationCertificate }>(`/vehicle-verifications/${id}`, { method: 'PATCH', body: JSON.stringify(input) })).certificate,
  submit: async (id: string) => (await apiClient<{ certificate: VerificationCertificate }>(`/vehicle-verifications/${id}/submit`, { method: 'POST' })).certificate,
  issue: async (id: string) => (await apiClient<{ certificate: VerificationCertificate }>(`/vehicle-verifications/${id}/issue`, { method: 'POST' })).certificate,
  revise: async (id: string) => (await apiClient<{ certificate: VerificationCertificate }>(`/vehicle-verifications/${id}/revisions`, { method: 'POST' })).certificate,
  revoke: async (id: string, reason: string) => (await apiClient<{ certificate: VerificationCertificate }>(`/vehicle-verifications/${id}/revoke`, { method: 'POST', body: JSON.stringify({ reason }) })).certificate,
  validatePublic: (token: string) => apiClient<{ certificate: Record<string, unknown> }>(`/vehicle-verifications/public/${token}`, { skipAuth: true }),
  ownerList: async (vehicleId: string) => (await apiClient<{ certificates: Array<{ id: string; seriesId: string; version: number; status: string; issuedAt: string | null; revokedAt: string | null; publicToken: string; publicAccessRevokedAt: string | null }> }>(`/vehicle-verifications/owner/vehicles/${vehicleId}`)).certificates,
  revokeOwnerPublicAccess: async (id: string) => apiClient<{ certificate: unknown }>(`/vehicle-verifications/owner/${id}/revoke-public-access`, { method: 'POST' }),
  getEvidenceLink: (evidenceId: string) => apiClient<{ url: string; expiresAt: string }>(`/evidences/${evidenceId}/link`),
};

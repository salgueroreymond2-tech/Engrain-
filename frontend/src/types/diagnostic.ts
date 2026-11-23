export type DiagnosticSource = 'OBD2' | 'MANUAL' | 'WORKSHOP';
export type DiagnosticStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'PARTIAL';

export interface DtcItem {
  code: string;
  status: 'PENDING' | 'CONFIRMED' | 'PERMANENT';
  description: string;
  severity?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}

export interface Diagnostic {
  id: string;
  vehicleId: string;
  createdById: string;
  source: DiagnosticSource;
  status: DiagnosticStatus;
  mileageKm?: number;
  dtcs: DtcItem[];
  payload?: Record<string, unknown>;
  performedAt?: string;
  scannedAt?: string;
  recordSource?: string;
  providerKey?: string;
  isSimulated?: boolean;
  physicalConnectionVerified?: boolean;
  measurements?: Array<{ metric: string; label?: string; rawValue?: string; normalizedValue?: number; unit?: string; capturedAt?: string }>;
  createdAt: string;
  updatedAt: string;
}

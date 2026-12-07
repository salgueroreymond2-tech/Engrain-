import { ApiResponse, ApiErrorResponse } from '../types/api';
import { Capacitor } from '@capacitor/core';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:3000/api/v1' : '');

export class ApiError extends Error {
  code: string;
  statusCode: number;
  details?: Array<{ path: string; message: string }>;
  requestId?: string;

  constructor(
    message: string,
    code: string,
    statusCode: number,
    details?: Array<{ path: string; message: string }>,
    requestId?: string
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    this.requestId = requestId;
  }
}

let currentToken: string | null = null;

export const setAuthToken = (token: string | null) => {
  currentToken = token;
  localStorage.removeItem('engrain_token');
  if (Capacitor.isNativePlatform()) {
    sessionStorage.removeItem('engrain_token');
    return;
  }
  if (token) {
    sessionStorage.setItem('engrain_token', token);
  } else {
    sessionStorage.removeItem('engrain_token');
  }
};

export const getAuthToken = (): string | null => {
  if (Capacitor.isNativePlatform()) return currentToken;
  if (!currentToken) {
    currentToken = sessionStorage.getItem('engrain_token');
    if (!currentToken) {
      const legacyToken = localStorage.getItem('engrain_token');
      localStorage.removeItem('engrain_token');
      if (legacyToken && legacyToken !== 'demo-jwt-token-engrain') {
        currentToken = legacyToken;
        sessionStorage.setItem('engrain_token', legacyToken);
      }
    }
  }
  return currentToken;
};

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
  skipAuth?: boolean;
}

export async function apiClient<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { params, headers, skipAuth, ...customConfig } = options;

  if (!API_BASE_URL) throw new ApiError('La API no está configurada para esta aplicación.', 'API_NOT_CONFIGURED', 0);

  if (Capacitor.isNativePlatform()) {
    let configured = false;
    try {
      const base = new URL(API_BASE_URL);
      configured = Boolean(import.meta.env.VITE_API_BASE_URL) && base.protocol === 'https:' && !base.username && !base.password;
    } catch { /* Missing or malformed URL fails closed. */ }
    if (!configured) throw new ApiError('Configurá una API HTTPS para usar la sesión real en Android.', 'API_NOT_CONFIGURED', 0);
  }

  let url = `${API_BASE_URL.replace(/\/+$/, '')}/${endpoint.replace(/^\/+/, '')}`;

  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        searchParams.append(key, String(value));
      }
    });
    const queryString = searchParams.toString();
    if (queryString) {
      url += `?${queryString}`;
    }
  }

  const token = !skipAuth ? getAuthToken() : null;
  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(headers as Record<string, string>),
  };

  const response = await fetch(url, {
    ...customConfig,
    headers: requestHeaders,
  });

  // 204 No Content
  if (response.status === 204) {
    return {} as T;
  }

  let data: ApiResponse<T> | ApiErrorResponse;
  try {
    data = await response.json();
  } catch {
    throw new ApiError(
      'Respuesta de red inválida o servidor no disponible.',
      'NETWORK_ERROR',
      response.status
    );
  }

  if (!response.ok || !data.success) {
    const errorPayload = !data.success
      ? data.error
      : { code: 'UNKNOWN_ERROR', message: response.statusText };
    const requestId = !data.success ? data.meta?.requestId : undefined;

    throw new ApiError(
      errorPayload.message || 'Error en la petición al servidor',
      errorPayload.code || 'UNKNOWN_ERROR',
      response.status,
      errorPayload.details,
      requestId
    );
  }

  return data.data;
}

export async function apiClientPdf(endpoint: string, body: object): Promise<Blob> {
  if (!API_BASE_URL) throw new ApiError('La API no está configurada para esta aplicación.', 'API_NOT_CONFIGURED', 0);
  if (Capacitor.isNativePlatform()) {
    let valid = false;
    try { const base = new URL(API_BASE_URL); valid = Boolean(import.meta.env.VITE_API_BASE_URL) && base.protocol === 'https:' && !base.username && !base.password; } catch { /* Fail closed. */ }
    if (!valid) throw new ApiError('Configurá una API HTTPS para Android.', 'API_NOT_CONFIGURED', 0);
  }
  const token = getAuthToken();
  const response = await fetch(`${API_BASE_URL.replace(/\/+$/, '')}/${endpoint.replace(/^\/+/, '')}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body), cache: 'no-store'
  });
  if (!response.ok || !response.headers.get('content-type')?.includes('application/pdf')) {
    let message = 'No se pudo descargar el PDF.';
    try { const payload = await response.json() as ApiErrorResponse; if (!payload.success) message = payload.error.message || message; } catch { /* Keep generic message. */ }
    throw new ApiError(message, 'PDF_DOWNLOAD_FAILED', response.status);
  }
  return response.blob();
}

export async function apiClientBlob(endpoint: string): Promise<Blob> {
  if (!API_BASE_URL) throw new ApiError('La API no está configurada para esta aplicación.', 'API_NOT_CONFIGURED', 0);
  if (Capacitor.isNativePlatform()) {
    let valid = false;
    try { const base = new URL(API_BASE_URL); valid = Boolean(import.meta.env.VITE_API_BASE_URL) && base.protocol === 'https:' && !base.username && !base.password; } catch { /* Fail closed. */ }
    if (!valid) throw new ApiError('Configura una API HTTPS para Android.', 'API_NOT_CONFIGURED', 0);
  }
  const token = getAuthToken();
  const response = await fetch(`${API_BASE_URL.replace(/\/+$/, '')}/${endpoint.replace(/^\/+/, '')}`, {
    method: 'GET', headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) }, cache: 'no-store'
  });
  if (!response.ok) {
    let message = 'No se pudieron descargar los datos.';
    try { const payload = await response.json() as ApiErrorResponse; if (!payload.success) message = payload.error.message || message; } catch { /* Keep generic message. */ }
    throw new ApiError(message, 'DOWNLOAD_FAILED', response.status);
  }
  return response.blob();
}

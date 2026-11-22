export type PassportUrlInfo = {
  publicUrl: string | null;
  localUrl: string | null;
  isConfigured: boolean;
  reason?: string;
};

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

function isLocalHost(hostname: string): boolean {
  if (LOCAL_HOSTS.has(hostname.toLowerCase())) return true;
  if (/^10\./.test(hostname) || /^192\.168\./.test(hostname)) return true;
  const match = hostname.match(/^172\.(\d{1,3})\./);
  return Boolean(match && Number(match[1]) >= 16 && Number(match[1]) <= 31);
}

function configuredOrigin(value: string | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || isLocalHost(url.hostname)) return null;
    return url.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

export function buildPassportUrl(token: string, origin: string): string {
  if (!/^[A-Za-z0-9._~-]+$/.test(token)) throw new Error('Token de pasaporte inválido');
  return new URL('/passport/' + encodeURIComponent(token), origin.replace(/\/$/, '') + '/').toString();
}

export function getPassportUrlInfo(token: string, currentOrigin: string): PassportUrlInfo {
  if (!token) return { publicUrl: null, localUrl: null, isConfigured: false, reason: 'Falta el token público.' };
  const localUrl = buildPassportUrl(token, currentOrigin);
  const origin = configuredOrigin(import.meta.env.VITE_PUBLIC_APP_URL || import.meta.env.VITE_PUBLIC_URL);
  if (!origin) return { publicUrl: null, localUrl, isConfigured: false, reason: 'Configura VITE_PUBLIC_APP_URL con una URL HTTPS pública.' };
  return { publicUrl: buildPassportUrl(token, origin), localUrl, isConfigured: true };
}

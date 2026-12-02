import { isIP } from 'node:net';

const raw = process.env.VITE_API_BASE_URL;
let parsed;
try { parsed = new URL(raw); } catch { /* Report a generic error without exposing values. */ }
const hostname = parsed?.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase() ?? '';
const ipv4 = isIP(hostname) === 4 ? hostname.split('.').map(Number) : undefined;
const privateIpv4 = ipv4 && (ipv4[0] === 0 || ipv4[0] === 10 || ipv4[0] === 127 || (ipv4[0] === 169 && ipv4[1] === 254) || (ipv4[0] === 172 && ipv4[1] >= 16 && ipv4[1] <= 31) || (ipv4[0] === 192 && ipv4[1] === 168));
const invalidHost = !hostname || hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local') || hostname === '::1' || hostname === '::' || hostname.startsWith('::ffff:') || hostname.startsWith('fe80:') || /^f[cd]/.test(hostname) && isIP(hostname) === 6 || privateIpv4;
if (!parsed || parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash || invalidHost || !/\/api\/v1\/?$/.test(parsed.pathname)) {
  console.error('VITE_API_BASE_URL debe ser una URL HTTPS pública, sin credenciales, que termine en /api/v1.');
  process.exit(1);
}

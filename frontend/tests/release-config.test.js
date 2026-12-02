import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const check = (url) => execFileSync(process.execPath, ['scripts/verify-release-api.mjs'], { env: { ...process.env, VITE_API_BASE_URL: url }, stdio: 'pipe' });

describe('configuración de publicación', () => {
  it('rechaza API local, insegura o con credenciales', () => {
    for (const url of ['http://localhost:3000/api/v1', 'https://localhost./api/v1', 'https://192.168.1.2/api/v1', 'https://[::1]/api/v1', 'https://user:secret@api.example.test/api/v1']) expect(() => check(url)).toThrow();
  });
  it('acepta la forma HTTPS requerida para el backend', () => {
    expect(() => check('https://api.example.test/api/v1')).not.toThrow();
  });
});

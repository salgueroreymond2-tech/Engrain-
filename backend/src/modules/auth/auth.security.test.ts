import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';

const { findFirst, updateMany } = vi.hoisted(() => ({ findFirst: vi.fn(), updateMany: vi.fn() }));
vi.mock('../../lib/prisma', () => ({ prisma: { authSession: { findFirst, updateMany } } }));

import { authenticate, authorize } from '../../middlewares/authenticate';
import { errorHandler } from '../../middlewares/error-handler';
import { createTokenPair, hashToken } from '../../shared/security/tokens';
import { authService } from './auth.service';

const user = { id: 'user-1', role: 'VEHICLE_OWNER' as const, isActive: true };
const sessionId = 'session-1';
const app = express();
app.get('/private', authenticate, (_req, res) => res.json({ role: res.locals.auth.role }));
app.get('/admin', authenticate, authorize('SUPER_ADMIN'), (_req, res) => res.json({ ok: true }));
app.use(errorHandler);

describe('Seguridad de sesiones', () => {
  beforeEach(() => vi.resetAllMocks());

  it('usa el rol vigente de la cuenta y rechaza sesiones revocadas', async () => {
    const token = createTokenPair(user, sessionId).accessToken;
    findFirst.mockResolvedValueOnce({ id: sessionId, user: { role: 'MECHANIC' } }).mockResolvedValueOnce(null);
    const current = await request(app).get('/private').set('Authorization', `Bearer ${token}`).expect(200);
    expect(current.body.role).toBe('MECHANIC');
    await request(app).get('/private').set('Authorization', `Bearer ${token}`).expect(401);
  });

  it('rejects malformed, incorrectly signed, and expired access tokens before querying sessions', async () => {
    const invalidSignature = jwt.sign({ sessionId, role: user.role, type: 'access' }, 'another-test-only-secret', {
      algorithm: 'HS256', subject: user.id, expiresIn: '15m'
    });
    const expired = jwt.sign({ sessionId, role: user.role, type: 'access', exp: Math.floor(Date.now() / 1000) - 60 }, env.JWT_ACCESS_SECRET, {
      algorithm: 'HS256', subject: user.id
    });
    for (const token of ['not-a-jwt', invalidSignature, expired]) {
      await request(app).get('/private').set('Authorization', `Bearer ${token}`).expect(401);
    }
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('checks authorization against the current database role', async () => {
    const token = createTokenPair(user, sessionId).accessToken;
    findFirst.mockResolvedValueOnce({ id: sessionId, user: { role: 'VEHICLE_OWNER' } });
    const response = await request(app).get('/admin').set('Authorization', `Bearer ${token}`).expect(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('no convierte un fallo de base de datos en una credencial inválida', async () => {
    findFirst.mockRejectedValue(new Error('error de infraestructura'));
    const token = createTokenPair(user, sessionId).accessToken;
    await request(app).get('/private').set('Authorization', `Bearer ${token}`).expect(500);
  });

  it('permite sólo una rotación simultánea del mismo refresh token', async () => {
    const original = createTokenPair(user, sessionId).refreshToken;
    let storedHash = hashToken(original);
    const snapshot = { id: sessionId, userId: user.id, user, refreshTokenHash: storedHash, revokedAt: null, expiresAt: new Date(Date.now() + 60_000) };
    findFirst.mockImplementation(async () => ({ ...snapshot }));
    updateMany.mockImplementation(async ({ where, data }: { where: { refreshTokenHash: string }; data: { refreshTokenHash?: string } }) => {
      if (where.refreshTokenHash !== storedHash) return { count: 0 };
      if (data.refreshTokenHash) storedHash = data.refreshTokenHash;
      return { count: 1 };
    });
    const results = await Promise.allSettled([authService.refresh(original, {}), authService.refresh(original, {})]);
    const accepted = results.filter((result) => result.status === 'fulfilled');
    expect(accepted).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    if (accepted[0].status === 'fulfilled') expect(storedHash).toBe(hashToken(accepted[0].value.refreshToken));
  });
});

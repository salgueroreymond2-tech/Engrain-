import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../middlewares/authenticate', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../middlewares/authenticate')>();
  return { ...original, authenticate: (req: express.Request, res: express.Response, next: express.NextFunction) => {
    res.locals.auth = { id: 'user-test', role: req.header('x-test-role') ?? 'VEHICLE_OWNER', sessionId: 'session-test' };
    next();
  } };
});

import { agentRouter } from './agent.router';
import { errorHandler } from '../../middlewares/error-handler';

const app = express();
app.use('/ai', agentRouter);
app.use(errorHandler);

describe('Acceso al catálogo de workflows', () => {
  it('permite consultar las definiciones a un administrador de taller', async () => {
    const response = await request(app).get('/ai/workflows').set('x-test-role', 'WORKSHOP_ADMIN').expect(200);
    expect(response.body.data.workflows).toHaveLength(11);
  });

  it('rechaza roles sin acceso de administración', async () => {
    await request(app).get('/ai/workflows').set('x-test-role', 'MECHANIC').expect(403);
    await request(app).get('/ai/workflows').set('x-test-role', 'VEHICLE_OWNER').expect(403);
  });
});

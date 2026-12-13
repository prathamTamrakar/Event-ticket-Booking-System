import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { BadRequestError, ConflictError, ForbiddenError } from '../../src/errors/AppError';
import { errorHandler } from '../../src/middleware/errorHandler';

function createTestApp() {
  const app = express();
  app.use(express.json());

  app.get('/bad-request', () => {
    throw new BadRequestError('Invalid request parameters');
  });

  app.get('/conflict', () => {
    throw new ConflictError('Resource already exists');
  });

  app.get('/forbidden', () => {
    throw new ForbiddenError('Admin access required');
  });

  app.post('/zod-error', (req, _res, next) => {
    try {
      z.object({ email: z.string().email() }).parse(req.body);
    } catch (error) {
      next(error);
    }
  });

  app.get('/unexpected', () => {
    throw new Error('Sensitive database connection string leaked');
  });

  app.use(errorHandler);
  return app;
}

describe('Centralized errorHandler', () => {
  const app = createTestApp();

  it('formats AppError subclasses with their status code and message', async () => {
    const badRes = await request(app).get('/bad-request');
    expect(badRes.status).toBe(400);
    expect(badRes.body.error.message).toBe('Invalid request parameters');

    const conflictRes = await request(app).get('/conflict');
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.error.message).toBe('Resource already exists');

    const forbiddenRes = await request(app).get('/forbidden');
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.error.message).toBe('Admin access required');
  });

  it('formats ZodError as 400 validation error with details', async () => {
    const res = await request(app).post('/zod-error').send({ email: 'invalid' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.error.details)).toBe(true);
  });

  it('masks unexpected internal errors as 500 without leaking details', async () => {
    const res = await request(app).get('/unexpected');
    expect(res.status).toBe(500);
    expect(res.body.error.message).toBe('Internal server error');
    expect(JSON.stringify(res.body)).not.toContain('Sensitive database connection string');
  });
});

import express from 'express';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/config/prisma';
import { authenticate, requireRole } from '../../src/middleware/auth.middleware';
import { errorHandler } from '../../src/middleware/errorHandler';
import { signAccessToken } from '../../src/utils/jwt';
import { hashPassword } from '../../src/utils/password';
import { disconnectDatabase, resetDatabase } from '../helpers/db';

function createProtectedTestApp() {
  const app = express();
  app.use(express.json());

  app.get('/protected', authenticate, (req, res) => {
    res.status(200).json({ user: req.user });
  });

  app.get('/admin-only', authenticate, requireRole('ADMIN'), (req, res) => {
    res.status(200).json({ ok: true, adminId: req.user?.id });
  });

  app.use(errorHandler);
  return app;
}

describe('Authentication and role authorization middleware', () => {
  const app = createProtectedTestApp();

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('rejects requests without an Authorization header with 401', async () => {
    const response = await request(app).get('/protected');
    expect(response.status).toBe(401);
  });

  it('rejects requests with malformed Authorization header with 401', async () => {
    const response = await request(app)
      .get('/protected')
      .set('Authorization', 'Basic some-credentials');
    expect(response.status).toBe(401);
  });

  it('rejects invalid JWT tokens with 401', async () => {
    const response = await request(app)
      .get('/protected')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(response.status).toBe(401);
  });

  it('rejects expired JWT tokens with 401', async () => {
    const user = await prisma.user.create({
      data: {
        name: 'Expired User',
        email: 'expired@example.com',
        passwordHash: await hashPassword('Password123!'),
        role: 'USER',
      },
    });
    const expiredToken = signAccessToken(
      { sub: user.id, email: user.email, role: user.role },
      '-1s',
    );

    const response = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(response.status).toBe(401);
  });

  it('rejects valid JWT if user no longer exists in database with 401', async () => {
    const orphanToken = signAccessToken({
      sub: '00000000-0000-4000-8000-000000000000',
      email: 'ghost@example.com',
      role: 'USER',
    });

    const response = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${orphanToken}`);
    expect(response.status).toBe(401);
  });

  it('attaches authenticated user to req.user for valid Bearer token', async () => {
    const user = await prisma.user.create({
      data: {
        name: 'Regular User',
        email: 'user@example.com',
        passwordHash: await hashPassword('Password123!'),
        role: 'USER',
      },
    });
    const token = signAccessToken({ sub: user.id, email: user.email, role: user.role });

    const response = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      id: user.id,
      email: 'user@example.com',
      role: 'USER',
    });
  });

  it('rejects normal USER accessing admin-only route with 403', async () => {
    const user = await prisma.user.create({
      data: {
        name: 'Regular User',
        email: 'user@example.com',
        passwordHash: await hashPassword('Password123!'),
        role: 'USER',
      },
    });
    const token = signAccessToken({ sub: user.id, email: user.email, role: user.role });

    const response = await request(app)
      .get('/admin-only')
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(403);
  });

  it('allows ADMIN user to access admin-only route', async () => {
    const admin = await prisma.user.create({
      data: {
        name: 'Admin User',
        email: 'admin@example.com',
        passwordHash: await hashPassword('Password123!'),
        role: 'ADMIN',
      },
    });
    const token = signAccessToken({ sub: admin.id, email: admin.email, role: admin.role });

    const response = await request(app)
      .get('/admin-only')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true, adminId: admin.id });
  });
});

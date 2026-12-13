import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { verifyAccessToken } from '../../src/utils/jwt';
import { disconnectDatabase, resetDatabase } from '../helpers/db';

describe('POST /api/auth/login', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('authenticates valid credentials and returns user profile with JWT token', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Bob Smith',
      email: 'bob@example.com',
      password: 'Password123!',
    });

    const response = await request(app).post('/api/auth/login').send({
      email: 'BOB@example.com',
      password: 'Password123!',
    });

    expect(response.status).toBe(200);
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user).toMatchObject({
      name: 'Bob Smith',
      email: 'bob@example.com',
      role: 'USER',
    });
    expect(response.body.user.passwordHash).toBeUndefined();

    const claims = verifyAccessToken(response.body.token);
    expect(claims.sub).toBe(response.body.user.id);
    expect(claims.email).toBe('bob@example.com');
    expect(claims.role).toBe('USER');
  });

  it('rejects incorrect password with 401', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Bob Smith',
      email: 'bob@example.com',
      password: 'Password123!',
    });

    const response = await request(app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'WrongPassword!',
    });

    expect(response.status).toBe(401);
    expect(response.body.error.message).toBe('Invalid email or password');
  });

  it('rejects unknown email with 401 using uniform error message', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'unknown@example.com',
      password: 'Password123!',
    });

    expect(response.status).toBe(401);
    expect(response.body.error.message).toBe('Invalid email or password');
  });

  it('rejects invalid login payload with 400', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'not-an-email',
      password: '',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});

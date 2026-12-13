import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { disconnectDatabase, resetDatabase } from '../helpers/db';

describe('POST /api/auth/register', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('registers a new user with hashed password, USER role, and JWT token', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Alice Johnson',
      email: 'Alice@Example.com',
      password: 'Password123!',
    });

    expect(response.status).toBe(201);
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user).toMatchObject({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role: 'USER',
    });
    expect(response.body.user.passwordHash).toBeUndefined();
    expect(response.body.user.password).toBeUndefined();

    const storedUser = await prisma.user.findUnique({
      where: { email: 'alice@example.com' },
    });
    expect(storedUser).not.toBeNull();
    expect(storedUser?.passwordHash).not.toBe('Password123!');
    expect(storedUser?.passwordHash.startsWith('$2')).toBe(true);
    expect(storedUser?.role).toBe('USER');
  });

  it('rejects duplicate email registration with 409', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    const duplicateRes = await request(app).post('/api/auth/register').send({
      name: 'Alice Two',
      email: 'ALICE@example.com',
      password: 'Password123!',
    });

    expect(duplicateRes.status).toBe(409);
    expect(duplicateRes.body.error.message).toMatch(/email/i);
  });

  it('rejects invalid email format with 400', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'not-an-email',
      password: 'Password123!',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects weak or short passwords with 400', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'short',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects missing name with 400', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: '   ',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('prevents role escalation when client supplies role ADMIN', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Mallory',
      email: 'mallory@example.com',
      password: 'Password123!',
      role: 'ADMIN',
    });

    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe('USER');

    const storedUser = await prisma.user.findUnique({
      where: { email: 'mallory@example.com' },
    });
    expect(storedUser?.role).toBe('USER');
  });
});

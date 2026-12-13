import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { signAccessToken } from '../../src/utils/jwt';
import { hashPassword } from '../../src/utils/password';
import { disconnectDatabase, resetDatabase } from '../helpers/db';

async function createUser(role: 'USER' | 'ADMIN', email: string) {
  const user = await prisma.user.create({
    data: {
      name: role === 'ADMIN' ? 'Admin' : 'User',
      email,
      passwordHash: await hashPassword('Password123!'),
      role,
    },
  });
  const token = signAccessToken({ sub: user.id, email: user.email, role: user.role });
  return { user, token };
}

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

describe('POST /api/events/:id/add-seats', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('rejects unauthenticated requests with 401', async () => {
    const response = await request(app)
      .post('/api/events/00000000-0000-4000-8000-000000000000/add-seats')
      .send({ seats: 10 });

    expect(response.status).toBe(401);
  });

  it('allows ADMIN to add seats to an active event', async () => {
    const { token } = await createUser('ADMIN', 'admin@example.com');
    const event = await prisma.event.create({
      data: {
        eventCode: 'SEATS-1',
        name: 'Expandable Event',
        venue: 'Main Hall',
        category: 'Conference',
        dateTime: daysFromNow(8),
        ticketPrice: 50,
        seatsAvailable: 20,
      },
    });

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 15 });

    expect(response.status).toBe(200);
    expect(response.body.event.seatsAvailable).toBe(35);

    const updated = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updated?.seatsAvailable).toBe(35);
  });

  it('rejects normal USER attempting to add seats with 403', async () => {
    const { token } = await createUser('USER', 'user@example.com');
    const event = await prisma.event.create({
      data: {
        eventCode: 'SEATS-2',
        name: 'Protected Event',
        venue: 'Hall B',
        category: 'Music',
        dateTime: daysFromNow(5),
        ticketPrice: 30,
        seatsAvailable: 10,
      },
    });

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 10 });

    expect(response.status).toBe(403);
    const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchanged?.seatsAvailable).toBe(10);
  });

  it('rejects invalid seat quantities (zero, negative, fractional, missing, string) with 400', async () => {
    const { token } = await createUser('ADMIN', 'admin@example.com');
    const event = await prisma.event.create({
      data: {
        eventCode: 'SEATS-3',
        name: 'Validation Event',
        venue: 'Hall C',
        category: 'Workshop',
        dateTime: daysFromNow(5),
        ticketPrice: 20,
        seatsAvailable: 10,
      },
    });

    for (const payload of [{ seats: 0 }, { seats: -5 }, { seats: 2.5 }, { seats: '10' }, {}]) {
      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${token}`)
        .send(payload);
      expect(response.status).toBe(400);
    }

    const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchanged?.seatsAvailable).toBe(10);
  });

  it('returns 404 for nonexistent or soft-deleted events', async () => {
    const { token } = await createUser('ADMIN', 'admin@example.com');

    const missingRes = await request(app)
      .post('/api/events/00000000-0000-4000-8000-000000000000/add-seats')
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 5 });
    expect(missingRes.status).toBe(404);

    const deletedEvent = await prisma.event.create({
      data: {
        eventCode: 'SEATS-DEL',
        name: 'Deleted Event',
        venue: 'Hall Z',
        category: 'Arts',
        dateTime: daysFromNow(5),
        ticketPrice: 15,
        seatsAvailable: 10,
        deletedAt: new Date(),
      },
    });

    const deletedRes = await request(app)
      .post(`/api/events/${deletedEvent.id}/add-seats`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 5 });
    expect(deletedRes.status).toBe(404);
  });
});

import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { signAccessToken } from '../../src/utils/jwt';
import { hashPassword } from '../../src/utils/password';
import { disconnectDatabase, resetDatabase } from '../helpers/db';

async function createUser(email: string) {
  const user = await prisma.user.create({
    data: {
      name: email.split('@')[0],
      email,
      passwordHash: await hashPassword('Password123!'),
      role: 'USER',
    },
  });
  const token = signAccessToken({ sub: user.id, email: user.email, role: user.role });
  return { user, token };
}

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

describe('GET /api/bookings/me', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('rejects unauthenticated requests with 401', async () => {
    const response = await request(app).get('/api/bookings/me');
    expect(response.status).toBe(401);
  });

  it('returns an empty list when the authenticated user has no bookings', async () => {
    const { token } = await createUser('empty@example.com');

    const response = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.bookings).toEqual([]);
  });

  it('returns only the authenticated user bookings including confirmed, cancelled, and event details', async () => {
    const { user: alice, token: aliceToken } = await createUser('alice@example.com');
    const { token: bobToken } = await createUser('bob@example.com');

    const eventOne = await prisma.event.create({
      data: {
        eventCode: 'MY-101',
        name: 'TypeScript Conf',
        venue: 'Main Hall',
        category: 'Technology',
        dateTime: daysFromNow(7),
        ticketPrice: 50,
        seatsAvailable: 20,
      },
    });
    const eventTwo = await prisma.event.create({
      data: {
        eventCode: 'MY-102',
        name: 'Jazz Evening',
        venue: 'Blue Note Club',
        category: 'Music',
        dateTime: daysFromNow(10),
        ticketPrice: 30,
        seatsAvailable: 20,
      },
    });

    const firstBooking = await request(app)
      .post(`/api/events/${eventOne.id}/book`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ tickets: 2 });

    const secondBooking = await request(app)
      .post(`/api/events/${eventTwo.id}/book`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ tickets: 1 });

    await request(app)
      .post(`/api/bookings/${secondBooking.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${aliceToken}`);

    // Bob's booking must never appear in Alice's history
    await request(app)
      .post(`/api/events/${eventOne.id}/book`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ tickets: 3 });

    // Soft-delete eventTwo to confirm historical booking info remains intact
    await prisma.event.update({
      where: { id: eventTwo.id },
      data: { deletedAt: new Date() },
    });

    const response = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${aliceToken}`);

    expect(response.status).toBe(200);
    expect(response.body.bookings).toHaveLength(2);
    expect(response.body.bookings.every((b: { userId: string }) => b.userId === alice.id)).toBe(
      true,
    );

    const byId = new Map<
      string,
      {
        status: string;
        totalPrice: number;
        event: { eventCode: string; name: string; venue: string };
      }
    >(
      response.body.bookings.map(
        (b: {
          id: string;
          status: string;
          totalPrice: number;
          event: { eventCode: string; name: string; venue: string };
        }) => [b.id, b],
      ),
    );

    const confirmed = byId.get(firstBooking.body.booking.id);
    expect(confirmed).toMatchObject({
      status: 'CONFIRMED',
      totalPrice: 100,
      event: {
        eventCode: 'MY-101',
        name: 'TypeScript Conf',
        venue: 'Main Hall',
      },
    });

    const cancelled = byId.get(secondBooking.body.booking.id);
    expect(cancelled).toMatchObject({
      status: 'CANCELLED',
      totalPrice: 30,
      event: {
        eventCode: 'MY-102',
        name: 'Jazz Evening',
        venue: 'Blue Note Club',
      },
    });
  });
});

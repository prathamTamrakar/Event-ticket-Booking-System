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

describe('POST /api/bookings/:id/cancel', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('rejects unauthenticated cancellation requests with 401', async () => {
    const response = await request(app).post(
      '/api/bookings/00000000-0000-4000-8000-000000000000/cancel',
    );
    expect(response.status).toBe(401);
  });

  it('cancels a confirmed booking, restores seats, and persists CANCELLED status', async () => {
    const { user, token } = await createUser('alice@example.com');
    const event = await prisma.event.create({
      data: {
        eventCode: 'CAN-101',
        name: 'Tech Workshop',
        venue: 'Room 101',
        category: 'Workshop',
        dateTime: daysFromNow(5),
        ticketPrice: 40,
        seatsAvailable: 10,
      },
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 4 });
    expect(bookRes.status).toBe(201);

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${token}`);

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking).toMatchObject({
      id: bookRes.body.booking.id,
      userId: user.id,
      eventId: event.id,
      tickets: 4,
      status: 'CANCELLED',
    });
    expect(cancelRes.body.booking.cancelledAt).toEqual(expect.any(String));

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.seatsAvailable).toBe(10);

    const storedBooking = await prisma.booking.findUnique({
      where: { id: bookRes.body.booking.id },
    });
    expect(storedBooking?.status).toBe('CANCELLED');
    expect(storedBooking?.cancelledAt).not.toBeNull();
  });

  it('rejects cancellation by another user with 403 and leaves booking and seats unchanged', async () => {
    const { token: ownerToken } = await createUser('owner@example.com');
    const { token: otherToken } = await createUser('other@example.com');
    const event = await prisma.event.create({
      data: {
        eventCode: 'OWN-101',
        name: 'Owner Event',
        venue: 'Hall A',
        category: 'Music',
        dateTime: daysFromNow(5),
        ticketPrice: 30,
        seatsAvailable: 10,
      },
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 3 });

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${otherToken}`);

    expect(cancelRes.status).toBe(403);

    const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchangedEvent?.seatsAvailable).toBe(7);

    const unchangedBooking = await prisma.booking.findUnique({
      where: { id: bookRes.body.booking.id },
    });
    expect(unchangedBooking?.status).toBe('CONFIRMED');
  });

  it('rejects duplicate cancellation with 409 and does not restore seats twice', async () => {
    const { token } = await createUser('alice@example.com');
    const event = await prisma.event.create({
      data: {
        eventCode: 'DUP-CAN',
        name: 'Duplicate Cancel Event',
        venue: 'Hall B',
        category: 'Arts',
        dateTime: daysFromNow(5),
        ticketPrice: 25,
        seatsAvailable: 10,
      },
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 3 });

    const firstCancel = await request(app)
      .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${token}`);
    expect(firstCancel.status).toBe(200);

    const secondCancel = await request(app)
      .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${token}`);
    expect(secondCancel.status).toBe(409);

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.seatsAvailable).toBe(10);
  });

  it('rejects cancellation after the event has started with 409', async () => {
    const { user, token } = await createUser('alice@example.com');
    const pastEvent = await prisma.event.create({
      data: {
        eventCode: 'STARTED-1',
        name: 'Already Started Event',
        venue: 'Hall C',
        category: 'Tech',
        dateTime: daysFromNow(-1),
        ticketPrice: 50,
        seatsAvailable: 5,
      },
    });
    const booking = await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: pastEvent.id,
        tickets: 2,
        ticketPriceAtBooking: 50,
        totalPrice: 100,
        status: 'CONFIRMED',
      },
    });

    const response = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(409);
    const unchangedEvent = await prisma.event.findUnique({ where: { id: pastEvent.id } });
    expect(unchangedEvent?.seatsAvailable).toBe(5);
  });

  it('returns 404 when cancelling a nonexistent booking', async () => {
    const { token } = await createUser('alice@example.com');

    const response = await request(app)
      .post('/api/bookings/00000000-0000-4000-8000-000000000000/cancel')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(404);
  });

  it('prevents concurrent cancellation requests from restoring seats multiple times', async () => {
    const { token } = await createUser('alice@example.com');
    const event = await prisma.event.create({
      data: {
        eventCode: 'CONC-CAN',
        name: 'Concurrent Cancel Event',
        venue: 'Arena',
        category: 'Music',
        dateTime: daysFromNow(6),
        ticketPrice: 60,
        seatsAvailable: 10,
      },
    });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 4 });
    expect(bookRes.status).toBe(201);

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
          .set('Authorization', `Bearer ${token}`),
      ),
    );

    const succeeded = results.filter((r) => r.status === 200);
    const conflicted = results.filter((r) => r.status === 409);

    expect(succeeded).toHaveLength(1);
    expect(conflicted).toHaveLength(4);

    const finalEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(finalEvent?.seatsAvailable).toBe(10);
  });
});

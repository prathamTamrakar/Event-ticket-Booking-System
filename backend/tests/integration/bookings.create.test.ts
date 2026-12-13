import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { signAccessToken } from '../../src/utils/jwt';
import { hashPassword } from '../../src/utils/password';
import { disconnectDatabase, resetDatabase } from '../helpers/db';

async function createUser(email: string, role: 'USER' | 'ADMIN' = 'USER') {
  const user = await prisma.user.create({
    data: {
      name: email.split('@')[0],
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

describe('POST /api/events/:id/book', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('rejects unauthenticated booking requests with 401', async () => {
    const response = await request(app)
      .post('/api/events/00000000-0000-4000-8000-000000000000/book')
      .send({ tickets: 2 });

    expect(response.status).toBe(401);
  });

  it('books tickets, reduces seats, computes server total, and preserves price after event price changes', async () => {
    const { user, token } = await createUser('alice@example.com');
    const event = await prisma.event.create({
      data: {
        eventCode: 'BOOK-101',
        name: 'Cloud Summit',
        venue: 'Bengaluru Hall',
        category: 'Technology',
        dateTime: daysFromNow(10),
        ticketPrice: 49.5,
        seatsAvailable: 10,
      },
    });

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        tickets: 3,
        ticketPrice: 0.01,
        totalPrice: 0.03,
      });

    expect(response.status).toBe(201);
    expect(response.body.booking).toMatchObject({
      userId: user.id,
      eventId: event.id,
      tickets: 3,
      ticketPriceAtBooking: 49.5,
      totalPrice: 148.5,
      status: 'CONFIRMED',
    });

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.seatsAvailable).toBe(7);

    const savedBooking = await prisma.booking.findUnique({
      where: { id: response.body.booking.id },
    });
    expect(savedBooking).not.toBeNull();
    expect(Number(savedBooking?.ticketPriceAtBooking)).toBe(49.5);
    expect(Number(savedBooking?.totalPrice)).toBe(148.5);

    // Change event ticketPrice afterward and verify historical booking price is preserved
    await prisma.event.update({
      where: { id: event.id },
      data: { ticketPrice: 99.0 },
    });

    const preservedBooking = await prisma.booking.findUnique({
      where: { id: response.body.booking.id },
    });
    expect(Number(preservedBooking?.ticketPriceAtBooking)).toBe(49.5);
    expect(Number(preservedBooking?.totalPrice)).toBe(148.5);
  });

  it('rejects zero, negative, fractional, missing, and non-numeric ticket quantities with 400', async () => {
    const { token } = await createUser('alice@example.com');
    const event = await prisma.event.create({
      data: {
        eventCode: 'VAL-101',
        name: 'Validation Event',
        venue: 'Hall A',
        category: 'Music',
        dateTime: daysFromNow(5),
        ticketPrice: 25,
        seatsAvailable: 10,
      },
    });

    for (const payload of [
      { tickets: 0 },
      { tickets: -2 },
      { tickets: 1.5 },
      { tickets: '2' },
      {},
    ]) {
      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${token}`)
        .send(payload);
      expect(response.status).toBe(400);
    }

    const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchangedEvent?.seatsAvailable).toBe(10);
  });

  it('rejects booking exceeding available seats with 409 and leaves seats unchanged', async () => {
    const { token } = await createUser('alice@example.com');
    const event = await prisma.event.create({
      data: {
        eventCode: 'SEAT-101',
        name: 'Limited Event',
        venue: 'Hall B',
        category: 'Workshop',
        dateTime: daysFromNow(5),
        ticketPrice: 30,
        seatsAvailable: 2,
      },
    });

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 3 });

    expect(response.status).toBe(409);

    const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchangedEvent?.seatsAvailable).toBe(2);
    expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(0);
  });

  it('rejects booking a sold-out event with 409', async () => {
    const { token } = await createUser('alice@example.com');
    const event = await prisma.event.create({
      data: {
        eventCode: 'SOLD-101',
        name: 'Sold Out Concert',
        venue: 'Arena',
        category: 'Music',
        dateTime: daysFromNow(5),
        ticketPrice: 80,
        seatsAvailable: 0,
      },
    });

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 1 });

    expect(response.status).toBe(409);
    const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchangedEvent?.seatsAvailable).toBe(0);
  });

  it('rejects booking a past event with 409 and leaves seats unchanged', async () => {
    const { token } = await createUser('alice@example.com');
    const event = await prisma.event.create({
      data: {
        eventCode: 'PAST-101',
        name: 'Started Event',
        venue: 'Old Hall',
        category: 'Arts',
        dateTime: daysFromNow(-1),
        ticketPrice: 20,
        seatsAvailable: 15,
      },
    });

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 2 });

    expect(response.status).toBe(409);
    const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchangedEvent?.seatsAvailable).toBe(15);
  });

  it('returns 404 when booking a nonexistent or soft-deleted event', async () => {
    const { token } = await createUser('alice@example.com');

    const missingRes = await request(app)
      .post('/api/events/00000000-0000-4000-8000-000000000000/book')
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 1 });
    expect(missingRes.status).toBe(404);

    const deletedEvent = await prisma.event.create({
      data: {
        eventCode: 'DEL-BOOK',
        name: 'Deleted Event',
        venue: 'Hall Z',
        category: 'Tech',
        dateTime: daysFromNow(4),
        ticketPrice: 40,
        seatsAvailable: 20,
        deletedAt: new Date(),
      },
    });

    const deletedRes = await request(app)
      .post(`/api/events/${deletedEvent.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 1 });
    expect(deletedRes.status).toBe(404);
  });

  it('prevents concurrent booking requests from overbooking available seats', async () => {
    const users = await Promise.all(
      Array.from({ length: 10 }, (_, idx) => createUser(`concurrent-${idx}@example.com`)),
    );
    const event = await prisma.event.create({
      data: {
        eventCode: 'CONC-101',
        name: 'High Demand Festival',
        venue: 'Stadium',
        category: 'Music',
        dateTime: daysFromNow(7),
        ticketPrice: 60,
        seatsAvailable: 5,
      },
    });

    const responses = await Promise.all(
      users.map(({ token }) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 1 }),
      ),
    );

    const succeeded = responses.filter((res) => res.status === 201);
    const conflicted = responses.filter((res) => res.status === 409);

    expect(succeeded).toHaveLength(5);
    expect(conflicted).toHaveLength(5);

    const finalEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(finalEvent?.seatsAvailable).toBe(0);

    const confirmedCount = await prisma.booking.count({
      where: { eventId: event.id, status: 'CONFIRMED' },
    });
    expect(confirmedCount).toBe(5);
  });
});

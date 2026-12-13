import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { signAccessToken } from '../../src/utils/jwt';
import { hashPassword } from '../../src/utils/password';
import { disconnectDatabase, resetDatabase } from '../helpers/db';

async function createTestUser(role: 'USER' | 'ADMIN', email: string) {
  const user = await prisma.user.create({
    data: {
      name: role === 'ADMIN' ? 'Admin User' : 'Regular User',
      email,
      passwordHash: await hashPassword('Password123!'),
      role,
    },
  });
  const token = signAccessToken({ sub: user.id, email: user.email, role: user.role });
  return { user, token };
}

function futureDateIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

describe('Events API - Update and Delete', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  describe('PUT /api/events/:id', () => {
    it('allows ADMIN to update an event while keeping its existing eventCode', async () => {
      const { token } = await createTestUser('ADMIN', 'admin@example.com');
      const event = await prisma.event.create({
        data: {
          eventCode: 'CONF-2026',
          name: 'Original Name',
          venue: 'Hall 1',
          category: 'Technology',
          dateTime: new Date(futureDateIso(10)),
          ticketPrice: 50,
          seatsAvailable: 100,
        },
      });

      const response = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: 'CONF-2026',
          name: 'Updated Name',
          description: 'Added description',
          venue: 'Main Auditorium',
          category: 'Technology',
          dateTime: futureDateIso(12),
          ticketPrice: 75.5,
          seatsAvailable: 120,
        });

      expect(response.status).toBe(200);
      expect(response.body.event).toMatchObject({
        id: event.id,
        eventCode: 'CONF-2026',
        name: 'Updated Name',
        description: 'Added description',
        venue: 'Main Auditorium',
        ticketPrice: 75.5,
        seatsAvailable: 120,
      });
    });

    it('rejects updating eventCode to a code already used by another event with 409', async () => {
      const { token } = await createTestUser('ADMIN', 'admin@example.com');
      const [first, second] = await Promise.all([
        prisma.event.create({
          data: {
            eventCode: 'CODE-A',
            name: 'Event A',
            venue: 'Venue A',
            category: 'Music',
            dateTime: new Date(futureDateIso(5)),
            ticketPrice: 30,
            seatsAvailable: 50,
          },
        }),
        prisma.event.create({
          data: {
            eventCode: 'CODE-B',
            name: 'Event B',
            venue: 'Venue B',
            category: 'Music',
            dateTime: new Date(futureDateIso(6)),
            ticketPrice: 35,
            seatsAvailable: 50,
          },
        }),
      ]);

      const response = await request(app)
        .put(`/api/events/${second.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: first.eventCode,
          name: 'Event B Updated',
          venue: 'Venue B',
          category: 'Music',
          dateTime: futureDateIso(6),
          ticketPrice: 35,
          seatsAvailable: 50,
        });

      expect(response.status).toBe(409);
      expect(response.body.error.message).toMatch(/event code/i);
    });

    it('rejects normal USER from updating an event with 403', async () => {
      const { token } = await createTestUser('USER', 'user@example.com');
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-1',
          name: 'Event 1',
          venue: 'Venue 1',
          category: 'Arts',
          dateTime: new Date(futureDateIso(4)),
          ticketPrice: 20,
          seatsAvailable: 25,
        },
      });

      const response = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: 'EVT-1',
          name: 'Hijacked',
          venue: 'Venue 1',
          category: 'Arts',
          dateTime: futureDateIso(4),
          ticketPrice: 20,
          seatsAvailable: 25,
        });

      expect(response.status).toBe(403);
    });

    it('returns 404 when updating a nonexistent event', async () => {
      const { token } = await createTestUser('ADMIN', 'admin@example.com');

      const response = await request(app)
        .put('/api/events/00000000-0000-4000-8000-000000000000')
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: 'NONE-1',
          name: 'Missing Event',
          venue: 'Nowhere',
          category: 'Music',
          dateTime: futureDateIso(5),
          ticketPrice: 20,
          seatsAvailable: 10,
        });

      expect(response.status).toBe(404);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('allows ADMIN to delete an event and hides it from active queries', async () => {
      const { token } = await createTestUser('ADMIN', 'admin@example.com');
      const event = await prisma.event.create({
        data: {
          eventCode: 'DEL-1',
          name: 'Disposable Event',
          venue: 'Hall X',
          category: 'Workshop',
          dateTime: new Date(futureDateIso(7)),
          ticketPrice: 15,
          seatsAvailable: 30,
        },
      });

      const delRes = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(delRes.status).toBe(200);

      const listRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${token}`);
      expect(listRes.body.events).toHaveLength(0);

      const secondDel = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${token}`);
      expect(secondDel.status).toBe(404);
    });

    it('safely deletes an event with existing bookings while preserving booking history', async () => {
      const { token: adminToken } = await createTestUser('ADMIN', 'admin@example.com');
      const { user } = await createTestUser('USER', 'buyer@example.com');
      const event = await prisma.event.create({
        data: {
          eventCode: 'HIST-1',
          name: 'Booked Event',
          venue: 'Grand Hall',
          category: 'Conference',
          dateTime: new Date(futureDateIso(8)),
          ticketPrice: 50,
          seatsAvailable: 18,
        },
      });
      const booking = await prisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          tickets: 2,
          ticketPriceAtBooking: 50,
          totalPrice: 100,
          status: 'CONFIRMED',
        },
      });

      const response = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);

      const preservedBooking = await prisma.booking.findUnique({
        where: { id: booking.id },
        include: { event: true },
      });
      expect(preservedBooking).not.toBeNull();
      expect(preservedBooking?.event.name).toBe('Booked Event');
      expect(preservedBooking?.event.deletedAt).not.toBeNull();
    });

    it('rejects normal USER from deleting an event with 403', async () => {
      const { token } = await createTestUser('USER', 'user@example.com');
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-LOCKED',
          name: 'Protected Event',
          venue: 'Hall Y',
          category: 'Music',
          dateTime: new Date(futureDateIso(9)),
          ticketPrice: 40,
          seatsAvailable: 60,
        },
      });

      const response = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(403);
    });

    it('returns 404 when deleting a nonexistent event', async () => {
      const { token } = await createTestUser('ADMIN', 'admin@example.com');

      const response = await request(app)
        .delete('/api/events/00000000-0000-4000-8000-000000000000')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(404);
    });
  });
});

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

describe('Events API - Create and List', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  describe('POST /api/events', () => {
    it('allows an ADMIN to create an event', async () => {
      const { token } = await createTestUser('ADMIN', 'admin@example.com');
      const dateTime = futureDateIso(7);

      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: 'TECH-2026',
          name: 'TypeScript Summit',
          description: 'Annual conference on strict TypeScript.',
          venue: 'Bengaluru Convention Center',
          category: 'Technology',
          dateTime,
          ticketPrice: 49.99,
          seatsAvailable: 150,
        });

      expect(response.status).toBe(201);
      expect(response.body.event).toMatchObject({
        eventCode: 'TECH-2026',
        name: 'TypeScript Summit',
        description: 'Annual conference on strict TypeScript.',
        venue: 'Bengaluru Convention Center',
        category: 'Technology',
        ticketPrice: 49.99,
        seatsAvailable: 150,
      });

      const saved = await prisma.event.findUnique({ where: { eventCode: 'TECH-2026' } });
      expect(saved).not.toBeNull();
      expect(Number(saved?.ticketPrice)).toBe(49.99);
    });

    it('rejects event creation by a normal USER with 403', async () => {
      const { token } = await createTestUser('USER', 'user@example.com');

      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: 'MUSIC-101',
          name: 'Indie Night',
          venue: 'City Hall',
          category: 'Music',
          dateTime: futureDateIso(5),
          ticketPrice: 25,
          seatsAvailable: 50,
        });

      expect(response.status).toBe(403);
    });

    it('rejects unauthenticated event creation with 401', async () => {
      const response = await request(app)
        .post('/api/events')
        .send({
          eventCode: 'MUSIC-101',
          name: 'Indie Night',
          venue: 'City Hall',
          category: 'Music',
          dateTime: futureDateIso(5),
          ticketPrice: 25,
          seatsAvailable: 50,
        });

      expect(response.status).toBe(401);
    });

    it('rejects duplicate eventCode with 409', async () => {
      const { token } = await createTestUser('ADMIN', 'admin@example.com');
      const payload = {
        eventCode: 'DUP-001',
        name: 'First Event',
        venue: 'Hall A',
        category: 'Workshop',
        dateTime: futureDateIso(5),
        ticketPrice: 20,
        seatsAvailable: 40,
      };

      await request(app).post('/api/events').set('Authorization', `Bearer ${token}`).send(payload);

      const dupRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({ ...payload, name: 'Second Event' });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error.message).toMatch(/event code/i);
    });

    it('rejects invalid event details with 400', async () => {
      const { token } = await createTestUser('ADMIN', 'admin@example.com');

      const invalidPriceRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: 'BAD-001',
          name: 'Invalid Price Event',
          venue: 'Hall A',
          category: 'Music',
          dateTime: futureDateIso(5),
          ticketPrice: -10,
          seatsAvailable: 50,
        });
      expect(invalidPriceRes.status).toBe(400);

      const fractionalSeatsRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: 'BAD-002',
          name: 'Fractional Seats Event',
          venue: 'Hall A',
          category: 'Music',
          dateTime: futureDateIso(5),
          ticketPrice: 15,
          seatsAvailable: 10.5,
        });
      expect(fractionalSeatsRes.status).toBe(400);

      const pastDateRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send({
          eventCode: 'BAD-003',
          name: 'Past Event',
          venue: 'Hall A',
          category: 'Music',
          dateTime: futureDateIso(-2),
          ticketPrice: 15,
          seatsAvailable: 10,
        });
      expect(pastDateRes.status).toBe(400);

      for (const badPrice of ['', false, null, '15']) {
        const nonNumericPriceRes = await request(app)
          .post('/api/events')
          .set('Authorization', `Bearer ${token}`)
          .send({
            eventCode: 'BAD-004',
            name: 'Non-Numeric Price Event',
            venue: 'Hall A',
            category: 'Music',
            dateTime: futureDateIso(5),
            ticketPrice: badPrice,
            seatsAvailable: 10,
          });
        expect(nonNumericPriceRes.status).toBe(400);
      }
    });
  });

  describe('GET /api/events', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const response = await request(app).get('/api/events');
      expect(response.status).toBe(401);
    });

    it('returns upcoming non-deleted events in chronological order and excludes past events', async () => {
      const { token } = await createTestUser('USER', 'user@example.com');

      await prisma.event.createMany({
        data: [
          {
            eventCode: 'PAST-1',
            name: 'Past Event',
            venue: 'Old Venue',
            category: 'Music',
            dateTime: new Date(Date.now() - 48 * 60 * 60 * 1000),
            ticketPrice: 20,
            seatsAvailable: 30,
          },
          {
            eventCode: 'UP-LATER',
            name: 'Later Upcoming Event',
            venue: 'Venue B',
            category: 'Tech',
            dateTime: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
            ticketPrice: 40,
            seatsAvailable: 100,
          },
          {
            eventCode: 'UP-SOONER',
            name: 'Sooner Upcoming Event',
            venue: 'Venue A',
            category: 'Tech',
            dateTime: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
            ticketPrice: 30,
            seatsAvailable: 50,
          },
          {
            eventCode: 'DELETED-1',
            name: 'Deleted Upcoming Event',
            venue: 'Venue C',
            category: 'Arts',
            dateTime: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
            ticketPrice: 15,
            seatsAvailable: 20,
            deletedAt: new Date(),
          },
        ],
      });

      const response = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(2);
      expect(response.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'UP-SOONER',
        'UP-LATER',
      ]);
    });
  });
});

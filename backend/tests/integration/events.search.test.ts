import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';
import { signAccessToken } from '../../src/utils/jwt';
import { hashPassword } from '../../src/utils/password';
import { disconnectDatabase, resetDatabase } from '../helpers/db';

async function createUserToken(): Promise<string> {
  const user = await prisma.user.create({
    data: {
      name: 'Search User',
      email: 'search@example.com',
      passwordHash: await hashPassword('Password123!'),
      role: 'USER',
    },
  });
  return signAccessToken({ sub: user.id, email: user.email, role: user.role });
}

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

async function seedSearchEvents() {
  await prisma.event.createMany({
    data: [
      {
        eventCode: 'TECH-BLR-1',
        name: 'TypeScript Architecture Summit',
        venue: 'Bengaluru Convention Center',
        category: 'Technology',
        dateTime: daysFromNow(5),
        ticketPrice: 120,
        seatsAvailable: 80,
      },
      {
        eventCode: 'TECH-MUM-2',
        name: 'Cloud Native Meetup',
        venue: 'Mumbai Tech Park',
        category: 'Technology',
        dateTime: daysFromNow(15),
        ticketPrice: 40,
        seatsAvailable: 60,
      },
      {
        eventCode: 'MUS-BLR-3',
        name: 'Acoustic Indie Night',
        venue: 'Bengaluru Amphitheatre',
        category: 'Music',
        dateTime: daysFromNow(10),
        ticketPrice: 65,
        seatsAvailable: 100,
      },
      {
        eventCode: 'PAST-TECH',
        name: 'Past TypeScript Talk',
        venue: 'Bengaluru Convention Center',
        category: 'Technology',
        dateTime: daysFromNow(-3),
        ticketPrice: 50,
        seatsAvailable: 20,
      },
      {
        eventCode: 'DEL-TECH',
        name: 'Deleted TypeScript Event',
        venue: 'Bengaluru Convention Center',
        category: 'Technology',
        dateTime: daysFromNow(6),
        ticketPrice: 50,
        seatsAvailable: 20,
        deletedAt: new Date(),
      },
    ],
  });
}

describe('GET /api/events/search', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('rejects unauthenticated requests with 401', async () => {
    const response = await request(app).get('/api/events/search');
    expect(response.status).toBe(401);
  });

  it('searches by event name with case-insensitive partial matching and excludes past/deleted events', async () => {
    const token = await createUserToken();
    await seedSearchEvents();

    const response = await request(app)
      .get('/api/events/search?name=typescript')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'TECH-BLR-1',
    ]);
  });

  it('searches by venue with case-insensitive partial matching in chronological order', async () => {
    const token = await createUserToken();
    await seedSearchEvents();

    const response = await request(app)
      .get('/api/events/search?venue=bengaluru')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'TECH-BLR-1',
      'MUS-BLR-3',
    ]);
  });

  it('filters by category case-insensitively', async () => {
    const token = await createUserToken();
    await seedSearchEvents();

    const response = await request(app)
      .get('/api/events/search?category=technology')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'TECH-BLR-1',
      'TECH-MUM-2',
    ]);
  });

  it('filters by date range', async () => {
    const token = await createUserToken();
    await seedSearchEvents();

    const startDate = daysFromNow(7).toISOString();
    const endDate = daysFromNow(12).toISOString();

    const response = await request(app)
      .get('/api/events/search')
      .query({ startDate, endDate })
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'MUS-BLR-3',
    ]);
  });

  it('filters by price range', async () => {
    const token = await createUserToken();
    await seedSearchEvents();

    const response = await request(app)
      .get('/api/events/search')
      .query({ minPrice: 50, maxPrice: 100 })
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'MUS-BLR-3',
    ]);
  });

  it('combines multiple search filters accurately', async () => {
    const token = await createUserToken();
    await seedSearchEvents();

    const response = await request(app)
      .get('/api/events/search')
      .query({
        venue: 'bengaluru',
        category: 'Technology',
        minPrice: 100,
        maxPrice: 150,
        startDate: daysFromNow(1).toISOString(),
        endDate: daysFromNow(8).toISOString(),
      })
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'TECH-BLR-1',
    ]);
  });

  it('rejects invalid price ranges and negative prices with 400', async () => {
    const token = await createUserToken();

    const invertedRes = await request(app)
      .get('/api/events/search')
      .query({ minPrice: 100, maxPrice: 50 })
      .set('Authorization', `Bearer ${token}`);
    expect(invertedRes.status).toBe(400);

    const negativeRes = await request(app)
      .get('/api/events/search')
      .query({ minPrice: -5 })
      .set('Authorization', `Bearer ${token}`);
    expect(negativeRes.status).toBe(400);
  });

  it('rejects invalid date formats and inverted date ranges with 400', async () => {
    const token = await createUserToken();

    const badDateRes = await request(app)
      .get('/api/events/search')
      .query({ startDate: 'not-a-date' })
      .set('Authorization', `Bearer ${token}`);
    expect(badDateRes.status).toBe(400);

    const invertedDatesRes = await request(app)
      .get('/api/events/search')
      .query({
        startDate: daysFromNow(10).toISOString(),
        endDate: daysFromNow(2).toISOString(),
      })
      .set('Authorization', `Bearer ${token}`);
    expect(invertedDatesRes.status).toBe(400);
  });
});

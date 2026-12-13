import { Prisma } from '@prisma/client';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../../src/config/prisma';
import { bookingService } from '../../src/services/booking.service';
import { hashPassword } from '../../src/utils/password';
import { disconnectDatabase, resetDatabase } from '../helpers/db';

describe('bookingService transaction rollback', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('rolls back seat decrement if booking record creation fails inside the transaction', async () => {
    const user = await prisma.user.create({
      data: {
        name: 'Rollback Tester',
        email: 'rollback@example.com',
        passwordHash: await hashPassword('Password123!'),
        role: 'USER',
      },
    });

    const event = await prisma.event.create({
      data: {
        eventCode: 'ROLLBACK-1',
        name: 'Transactional Event',
        venue: 'Main Hall',
        category: 'Tech',
        dateTime: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        ticketPrice: new Prisma.Decimal('50.00'),
        seatsAvailable: 10,
      },
    });

    const originalTransaction = prisma.$transaction.bind(prisma);
    const spy = vi.spyOn(prisma, '$transaction').mockImplementation(async (fn) => {
      return originalTransaction(async (tx) => {
        const proxyTx = new Proxy(tx, {
          get(target, prop, receiver) {
            if (prop === 'booking') {
              return {
                ...target.booking,
                create: async () => {
                  throw new Error('Simulated booking insert failure');
                },
              };
            }
            return Reflect.get(target, prop, receiver);
          },
        });
        return (fn as (client: typeof tx) => Promise<unknown>)(proxyTx as typeof tx);
      });
    });

    try {
      await expect(bookingService.bookTickets(user.id, event.id, 4)).rejects.toThrow(
        'Simulated booking insert failure',
      );
    } finally {
      spy.mockRestore();
    }

    const afterFailureEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(afterFailureEvent?.seatsAvailable).toBe(10);
    expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(0);
  });
});

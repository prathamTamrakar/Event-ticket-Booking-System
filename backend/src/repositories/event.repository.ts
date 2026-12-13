import { Prisma, type Event } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ConflictError } from '../errors/AppError';
import type { CreateEventInput, UpdateEventInput } from '../validators/event.validator';

function mapCreateOrUpdateData(input: CreateEventInput | UpdateEventInput) {
  return {
    eventCode: input.eventCode,
    name: input.name,
    description: input.description ?? null,
    venue: input.venue,
    category: input.category,
    dateTime: input.dateTime,
    ticketPrice: new Prisma.Decimal(input.ticketPrice.toFixed(2)),
    seatsAvailable: input.seatsAvailable,
  };
}

/**
 * Persistence operations for Event records.
 */
export const eventRepository = {
  async findByCode(eventCode: string): Promise<Event | null> {
    return prisma.event.findUnique({ where: { eventCode } });
  },

  async findActiveById(id: string): Promise<Event | null> {
    return prisma.event.findFirst({ where: { id, deletedAt: null } });
  },

  async findUpcoming(now: Date, includePast = false): Promise<Event[]> {
    return prisma.event.findMany({
      where: {
        deletedAt: null,
        ...(includePast ? {} : { dateTime: { gt: now } }),
      },
      orderBy: { dateTime: 'asc' },
    });
  },

  async create(input: CreateEventInput): Promise<Event> {
    try {
      return await prisma.event.create({
        data: mapCreateOrUpdateData(input),
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictError('Event code already exists');
      }
      throw error;
    }
  },

  async update(id: string, input: UpdateEventInput): Promise<Event> {
    try {
      return await prisma.event.update({
        where: { id },
        data: mapCreateOrUpdateData(input),
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictError('Event code already exists');
      }
      throw error;
    }
  },

  async softDelete(id: string): Promise<Event> {
    return prisma.event.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  },
};

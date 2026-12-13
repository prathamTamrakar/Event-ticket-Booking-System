import { Prisma, type Event } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ConflictError } from '../errors/AppError';
import type {
  CreateEventInput,
  SearchEventsInput,
  UpdateEventInput,
} from '../validators/event.validator';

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

  async search(filters: SearchEventsInput, now: Date): Promise<Event[]> {
    const conditions: Prisma.EventWhereInput[] = [{ deletedAt: null }, { dateTime: { gt: now } }];

    if (filters.name) {
      conditions.push({ name: { contains: filters.name, mode: 'insensitive' } });
    }
    if (filters.venue) {
      conditions.push({ venue: { contains: filters.venue, mode: 'insensitive' } });
    }
    if (filters.category) {
      conditions.push({ category: { equals: filters.category, mode: 'insensitive' } });
    }
    if (filters.startDate) {
      conditions.push({ dateTime: { gte: filters.startDate } });
    }
    if (filters.endDate) {
      conditions.push({ dateTime: { lte: filters.endDate } });
    }
    if (filters.minPrice !== undefined) {
      conditions.push({ ticketPrice: { gte: new Prisma.Decimal(filters.minPrice.toFixed(2)) } });
    }
    if (filters.maxPrice !== undefined) {
      conditions.push({ ticketPrice: { lte: new Prisma.Decimal(filters.maxPrice.toFixed(2)) } });
    }

    return prisma.event.findMany({
      where: { AND: conditions },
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

  async addSeats(id: string, seats: number): Promise<Event | null> {
    const result = await prisma.event.updateMany({
      where: { id, deletedAt: null },
      data: { seatsAvailable: { increment: seats } },
    });
    if (result.count === 0) {
      return null;
    }
    return prisma.event.findUnique({ where: { id } });
  },
};

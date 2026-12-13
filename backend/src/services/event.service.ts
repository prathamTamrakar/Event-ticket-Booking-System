import type { Event } from '@prisma/client';
import { ConflictError, NotFoundError } from '../errors/AppError';
import { eventRepository } from '../repositories/event.repository';
import type {
  CreateEventInput,
  SearchEventsInput,
  UpdateEventInput,
} from '../validators/event.validator';

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  description: string | null;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt: Date;
  updatedAt: Date;
}

export function toEventDto(event: Event): EventDto {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    description: event.description,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime,
    ticketPrice: Number(event.ticketPrice.toFixed(2)),
    seatsAvailable: event.seatsAvailable,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

/**
 * Business logic for event management and retrieval.
 */
export const eventService = {
  async createEvent(input: CreateEventInput): Promise<EventDto> {
    const existing = await eventRepository.findByCode(input.eventCode);
    if (existing) {
      throw new ConflictError('Event code already exists');
    }

    const created = await eventRepository.create(input);
    return toEventDto(created);
  },

  async listEvents(includePast = false): Promise<EventDto[]> {
    const events = await eventRepository.findUpcoming(new Date(), includePast);
    return events.map(toEventDto);
  },

  async searchEvents(filters: SearchEventsInput): Promise<EventDto[]> {
    const events = await eventRepository.search(filters, new Date());
    return events.map(toEventDto);
  },

  async updateEvent(id: string, input: UpdateEventInput): Promise<EventDto> {
    const existing = await eventRepository.findActiveById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    if (input.eventCode !== existing.eventCode) {
      const codeOwner = await eventRepository.findByCode(input.eventCode);
      if (codeOwner) {
        throw new ConflictError('Event code already exists');
      }
    }

    const updated = await eventRepository.update(id, input);
    return toEventDto(updated);
  },

  async deleteEvent(id: string): Promise<void> {
    const existing = await eventRepository.findActiveById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    await eventRepository.softDelete(id);
  },

  async addSeats(id: string, seats: number): Promise<EventDto> {
    const updated = await eventRepository.addSeats(id, seats);
    if (!updated) {
      throw new NotFoundError('Event not found');
    }
    return toEventDto(updated);
  },
};

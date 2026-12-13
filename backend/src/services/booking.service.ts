import type { Booking } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ConflictError, ForbiddenError, NotFoundError } from '../errors/AppError';
import { bookingRepository } from '../repositories/booking.repository';

import { toEventDto, type EventDto } from './event.service';

export interface BookingDto {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  ticketPriceAtBooking: number;
  totalPrice: number;
  status: 'CONFIRMED' | 'CANCELLED';
  bookedAt: Date;
  cancelledAt: Date | null;
}

export interface BookingWithEventDto extends BookingDto {
  event: EventDto;
}

export function toBookingDto(booking: Booking): BookingDto {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    ticketPriceAtBooking: Number(booking.ticketPriceAtBooking.toFixed(2)),
    totalPrice: Number(booking.totalPrice.toFixed(2)),
    status: booking.status,
    bookedAt: booking.bookedAt,
    cancelledAt: booking.cancelledAt,
  };
}

/**
 * Business logic for transactional ticket bookings.
 */
export const bookingService = {
  async bookTickets(userId: string, eventId: string, tickets: number): Promise<BookingDto> {
    return prisma.$transaction(async (tx) => {
      const now = new Date();
      const updatedCount = await bookingRepository.decrementSeatsIfAvailable(
        tx,
        eventId,
        tickets,
        now,
      );

      const event = await bookingRepository.findEventForBookingDiagnostic(tx, eventId);
      if (!event) {
        throw new NotFoundError('Event not found');
      }

      if (updatedCount === 0) {
        if (event.dateTime <= now) {
          throw new ConflictError('Event has already started');
        }
        if (event.seatsAvailable === 0) {
          throw new ConflictError('Event is sold out');
        }
        throw new ConflictError('Insufficient seats available');
      }

      const ticketPriceAtBooking = event.ticketPrice;
      const totalPrice = ticketPriceAtBooking.mul(tickets);

      const booking = await bookingRepository.createConfirmedBooking(tx, {
        userId,
        eventId,
        tickets,
        ticketPriceAtBooking,
        totalPrice,
      });

      return toBookingDto(booking);
    });
  },

  async cancelBooking(userId: string, bookingId: string): Promise<BookingDto> {
    return prisma.$transaction(async (tx) => {
      const booking = await bookingRepository.findBookingWithEventById(tx, bookingId);
      if (!booking) {
        throw new NotFoundError('Booking not found');
      }

      if (booking.userId !== userId) {
        throw new ForbiddenError('You can only cancel your own bookings');
      }

      if (booking.status === 'CANCELLED') {
        throw new ConflictError('Booking is already cancelled');
      }

      const now = new Date();
      if (booking.event.dateTime <= now) {
        throw new ConflictError('Cannot cancel booking after event has started');
      }

      const flippedCount = await bookingRepository.markCancelledIfConfirmed(
        tx,
        bookingId,
        userId,
        now,
      );
      if (flippedCount === 0) {
        throw new ConflictError('Booking is already cancelled');
      }

      await bookingRepository.restoreEventSeats(tx, booking.eventId, booking.tickets);

      const cancelled = await bookingRepository.findById(tx, bookingId);
      if (!cancelled) {
        throw new NotFoundError('Booking not found');
      }

      return toBookingDto(cancelled);
    });
  },

  async getMyBookings(userId: string): Promise<BookingWithEventDto[]> {
    const bookings = await bookingRepository.findByUserIdWithEvent(userId);
    return bookings.map((booking) => ({
      ...toBookingDto(booking),
      event: toEventDto(booking.event),
    }));
  },
};

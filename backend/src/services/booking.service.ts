import type { Booking } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ConflictError, NotFoundError } from '../errors/AppError';
import { bookingRepository } from '../repositories/booking.repository';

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
};

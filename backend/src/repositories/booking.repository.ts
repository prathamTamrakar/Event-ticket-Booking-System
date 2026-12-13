import { Prisma, type Booking, type Event } from '@prisma/client';
import { prisma } from '../config/prisma';

export interface CreateBookingData {
  userId: string;
  eventId: string;
  tickets: number;
  ticketPriceAtBooking: Prisma.Decimal;
  totalPrice: Prisma.Decimal;
}

/**
 * Transactional persistence helpers for bookings and atomic seat updates.
 */
export const bookingRepository = {
  async decrementSeatsIfAvailable(
    tx: Prisma.TransactionClient,
    eventId: string,
    tickets: number,
    now: Date,
  ): Promise<number> {
    const result = await tx.event.updateMany({
      where: {
        id: eventId,
        deletedAt: null,
        dateTime: { gt: now },
        seatsAvailable: { gte: tickets },
      },
      data: {
        seatsAvailable: { decrement: tickets },
      },
    });
    return result.count;
  },

  async findEventForBookingDiagnostic(
    tx: Prisma.TransactionClient,
    eventId: string,
  ): Promise<Event | null> {
    return tx.event.findFirst({
      where: { id: eventId, deletedAt: null },
    });
  },

  async createConfirmedBooking(
    tx: Prisma.TransactionClient,
    data: CreateBookingData,
  ): Promise<Booking> {
    return tx.booking.create({
      data: {
        userId: data.userId,
        eventId: data.eventId,
        tickets: data.tickets,
        ticketPriceAtBooking: data.ticketPriceAtBooking,
        totalPrice: data.totalPrice,
        status: 'CONFIRMED',
      },
    });
  },

  async findBookingWithEventById(tx: Prisma.TransactionClient, bookingId: string) {
    return tx.booking.findUnique({
      where: { id: bookingId },
      include: { event: true },
    });
  },

  async markCancelledIfConfirmed(
    tx: Prisma.TransactionClient,
    bookingId: string,
    userId: string,
    cancelledAt: Date,
  ): Promise<number> {
    const result = await tx.booking.updateMany({
      where: {
        id: bookingId,
        userId,
        status: 'CONFIRMED',
      },
      data: {
        status: 'CANCELLED',
        cancelledAt,
      },
    });
    return result.count;
  },

  async restoreEventSeats(
    tx: Prisma.TransactionClient,
    eventId: string,
    tickets: number,
  ): Promise<void> {
    await tx.event.update({
      where: { id: eventId },
      data: {
        seatsAvailable: { increment: tickets },
      },
    });
  },

  async findById(tx: Prisma.TransactionClient, bookingId: string): Promise<Booking | null> {
    return tx.booking.findUnique({ where: { id: bookingId } });
  },

  async findByUserIdWithEvent(userId: string) {
    return prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
  },
};

import { Prisma, type Booking, type Event } from '@prisma/client';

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
};

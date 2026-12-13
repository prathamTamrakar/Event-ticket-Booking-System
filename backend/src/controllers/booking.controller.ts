import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../errors/AppError';
import { bookingService } from '../services/booking.service';
import { bookTicketsSchema } from '../validators/booking.validator';
import { eventIdParamSchema } from '../validators/event.validator';

/**
 * HTTP request handlers for ticket booking routes.
 */
export const bookingController = {
  async book(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }
      const { id: eventId } = eventIdParamSchema.parse(req.params);
      const { tickets } = bookTicketsSchema.parse(req.body);
      const booking = await bookingService.bookTickets(req.user.id, eventId, tickets);
      res.status(201).json({ booking });
    } catch (error) {
      next(error);
    }
  },
};

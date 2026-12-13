import type { NextFunction, Request, Response } from 'express';
import { eventService } from '../services/event.service';
import { createEventSchema } from '../validators/event.validator';

/**
 * HTTP request handlers for event routes.
 */
export const eventController = {
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const input = createEventSchema.parse(req.body);
      const event = await eventService.createEvent(input);
      res.status(201).json({ event });
    } catch (error) {
      next(error);
    }
  },

  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const includePast = req.user?.role === 'ADMIN' && req.query.includePast === 'true';
      const events = await eventService.listEvents(includePast);
      res.status(200).json({ events });
    } catch (error) {
      next(error);
    }
  },
};

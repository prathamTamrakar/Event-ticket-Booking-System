import type { NextFunction, Request, Response } from 'express';
import { eventService } from '../services/event.service';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../validators/event.validator';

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

  async search(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters = searchEventsQuerySchema.parse(req.query);
      const events = await eventService.searchEvents(filters);
      res.status(200).json({ events });
    } catch (error) {
      next(error);
    }
  },

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = eventIdParamSchema.parse(req.params);
      const input = updateEventSchema.parse(req.body);
      const event = await eventService.updateEvent(id, input);
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = eventIdParamSchema.parse(req.params);
      await eventService.deleteEvent(id);
      res.status(200).json({ message: 'Event deleted successfully' });
    } catch (error) {
      next(error);
    }
  },

  async addSeats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = eventIdParamSchema.parse(req.params);
      const { seats } = addSeatsSchema.parse(req.body);
      const event = await eventService.addSeats(id, seats);
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  },
};

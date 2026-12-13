import { z } from 'zod';

const isoDateSchema = z
  .string()
  .datetime({ message: 'dateTime must be a valid ISO-8601 UTC datetime' })
  .transform((value) => new Date(value));

const baseEventSchema = z.object({
  eventCode: z.string().trim().min(2, 'eventCode must be at least 2 characters').max(50),
  name: z.string().trim().min(2, 'name must be at least 2 characters').max(150),
  description: z.string().trim().max(2000).nullable().optional(),
  venue: z.string().trim().min(2, 'venue must be at least 2 characters').max(200),
  category: z.string().trim().min(2, 'category must be at least 2 characters').max(80),
  ticketPrice: z.coerce
    .number()
    .finite()
    .min(0, 'ticketPrice must be zero or positive')
    .max(1000000),
  seatsAvailable: z
    .number()
    .int('seatsAvailable must be a whole number')
    .min(0, 'seatsAvailable cannot be negative')
    .max(1000000),
});

export const createEventSchema = baseEventSchema.extend({
  dateTime: isoDateSchema.refine((date) => date.getTime() > Date.now(), {
    message: 'Event dateTime must be in the future',
  }),
});

export const updateEventSchema = baseEventSchema.extend({
  dateTime: isoDateSchema,
});

export const eventIdParamSchema = z.object({
  id: z.string().uuid('Invalid event id'),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;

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
  ticketPrice: z
    .number({
      required_error: 'ticketPrice is required',
      invalid_type_error: 'ticketPrice must be a valid number',
    })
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

export const addSeatsSchema = z.object({
  seats: z
    .number({
      required_error: 'seats is required',
      invalid_type_error: 'seats must be a positive integer',
    })
    .int('seats must be a whole number')
    .positive('seats must be at least 1')
    .max(1000000, 'seats exceeds maximum allowed'),
});

const emptyToUndefined = (value: unknown): unknown => {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }
  return value;
};

function parseSearchDate(value: string, boundary: 'start' | 'end'): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const suffix = boundary === 'start' ? 'T00:00:00.000Z' : 'T23:59:59.999Z';
    return new Date(`${value}${suffix}`);
  }
  return new Date(value);
}

function searchDateSchema(boundary: 'start' | 'end') {
  return z.preprocess(
    emptyToUndefined,
    z
      .string()
      .refine((val) => /^\d{4}-\d{2}-\d{2}$/.test(val) || !Number.isNaN(Date.parse(val)), {
        message: 'Invalid date format',
      })
      .transform((val) => parseSearchDate(val, boundary))
      .refine((date) => !Number.isNaN(date.getTime()), { message: 'Invalid date format' })
      .optional(),
  );
}

const optionalNonNegativeNumber = z.preprocess(
  emptyToUndefined,
  z.coerce.number().finite().min(0, 'Price filter cannot be negative').optional(),
);

const optionalTrimmedString = z.preprocess(emptyToUndefined, z.string().trim().min(1).optional());

export const searchEventsQuerySchema = z
  .object({
    name: optionalTrimmedString,
    venue: optionalTrimmedString,
    category: optionalTrimmedString,
    startDate: searchDateSchema('start'),
    endDate: searchDateSchema('end'),
    minPrice: optionalNonNegativeNumber,
    maxPrice: optionalNonNegativeNumber,
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.startDate > data.endDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startDate'],
        message: 'startDate cannot be after endDate',
      });
    }
    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice cannot exceed maxPrice',
      });
    }
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchEventsInput = z.infer<typeof searchEventsQuerySchema>;

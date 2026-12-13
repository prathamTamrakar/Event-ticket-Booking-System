import { z } from 'zod';

export const bookTicketsSchema = z.object({
  tickets: z
    .number({
      required_error: 'tickets is required',
      invalid_type_error: 'tickets must be a positive integer',
    })
    .int('tickets must be a whole number')
    .positive('tickets must be at least 1')
    .max(100000, 'tickets exceeds maximum allowed per booking'),
});

export const bookingIdParamSchema = z.object({
  id: z.string().uuid('Invalid booking id'),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;

import { z } from 'zod';

export const bookTicketsSchema = z.object({
  tickets: z
    .number({ required_error: 'Ticket quantity is required' })
    .int('Ticket quantity must be an integer')
    .positive('Ticket quantity must be at least 1')
});

export const bookingIdParamSchema = z.object({
  id: z.string().uuid('Invalid booking ID')
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;

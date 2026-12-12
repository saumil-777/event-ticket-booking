import { z } from 'zod';

const futureDateSchema = z
  .string({ required_error: 'Event date/time is required' })
  .datetime({ message: 'Invalid ISO-8601 date/time' })
  .refine((value) => new Date(value).getTime() > Date.now(), {
    message: 'Event date/time must be in the future'
  });

const optionalQueryInt = (fieldName: string) =>
  z.preprocess(
    (val) => (val === '' || val === undefined ? undefined : val),
    z.coerce
      .number({ invalid_type_error: `${fieldName} must be a valid integer` })
      .int(`${fieldName} must be an integer`)
      .min(0, `${fieldName} must be non-negative`)
      .optional()
  );

const optionalQueryDate = (fieldName: string) =>
  z.preprocess(
    (val) => (val === '' || val === undefined ? undefined : val),
    z
      .string()
      .refine((val) => !Number.isNaN(Date.parse(val)), {
        message: `${fieldName} must be a valid date`
      })
      .optional()
  );

export const eventIdParamSchema = z.object({
  id: z.string().uuid('Invalid event ID')
});

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(1, 'Event code is required').max(50),
  name: z.string().trim().min(1, 'Event name is required').max(200),
  venue: z.string().trim().min(1, 'Venue is required').max(200),
  category: z.string().trim().min(1, 'Category is required').max(100),
  dateTime: futureDateSchema,
  ticketPrice: z.number().int('Ticket price must be an integer').min(0, 'Ticket price must be non-negative'),
  availableSeats: z.number().int('Available seats must be an integer').positive('Available seats must be at least 1')
});

export const updateEventSchema = z
  .object({
    eventCode: z.string().trim().min(1).max(50).optional(),
    name: z.string().trim().min(1).max(200).optional(),
    venue: z.string().trim().min(1).max(200).optional(),
    category: z.string().trim().min(1).max(100).optional(),
    dateTime: futureDateSchema.optional(),
    ticketPrice: z.number().int('Ticket price must be an integer').min(0, 'Ticket price must be non-negative').optional(),
    availableSeats: z.number().int('Available seats must be an integer').positive('Available seats must be at least 1').optional()
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update'
  });

export const addSeatsSchema = z.object({
  seats: z.number().int('Seats must be an integer').positive('Seats must be at least 1')
});

export const searchEventsQuerySchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    venue: z.string().trim().min(1).optional(),
    category: z.string().trim().min(1).optional(),
    startDate: optionalQueryDate('startDate'),
    endDate: optionalQueryDate('endDate'),
    minPrice: optionalQueryInt('minPrice'),
    maxPrice: optionalQueryInt('maxPrice')
  })
  .refine(
    (data) =>
      data.minPrice === undefined ||
      data.maxPrice === undefined ||
      data.minPrice <= data.maxPrice,
    { message: 'minPrice cannot exceed maxPrice' }
  )
  .refine(
    (data) =>
      data.startDate === undefined ||
      data.endDate === undefined ||
      new Date(data.startDate).getTime() <= new Date(data.endDate).getTime(),
    { message: 'startDate cannot be after endDate' }
  );

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;

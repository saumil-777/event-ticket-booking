import { Router } from 'express';
import {
  addSeats,
  createEvent,
  deleteEvent,
  listEvents,
  searchEvents,
  updateEvent
} from '../controllers/event.controller';
import { bookEvent } from '../controllers/booking.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import {
  validateBody,
  validateParams,
  validateQuery
} from '../middleware/validate.middleware';
import { bookTicketsSchema } from '../validators/booking.validator';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  searchEventsQuerySchema,
  updateEventSchema
} from '../validators/event.validator';

export const eventRouter = Router();

eventRouter.get('/search', validateQuery(searchEventsQuerySchema), searchEvents);
eventRouter.get('/', listEvents);

eventRouter.post(
  '/',
  authenticate,
  authorize('ADMIN'),
  validateBody(createEventSchema),
  createEvent
);

eventRouter.put(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  validateParams(eventIdParamSchema),
  validateBody(updateEventSchema),
  updateEvent
);

eventRouter.delete(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  validateParams(eventIdParamSchema),
  deleteEvent
);

eventRouter.post(
  '/:id/add-seats',
  authenticate,
  authorize('ADMIN'),
  validateParams(eventIdParamSchema),
  validateBody(addSeatsSchema),
  addSeats
);

eventRouter.post(
  '/:id/book',
  authenticate,
  validateParams(eventIdParamSchema),
  validateBody(bookTicketsSchema),
  bookEvent
);

import { Router } from 'express';
import { cancelBooking, getMyBookings } from '../controllers/booking.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validateParams } from '../middleware/validate.middleware';
import { bookingIdParamSchema } from '../validators/booking.validator';

export const bookingRouter = Router();

bookingRouter.get('/me', authenticate, getMyBookings);

bookingRouter.post(
  '/:id/cancel',
  authenticate,
  validateParams(bookingIdParamSchema),
  cancelBooking
);

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { healthRouter } from './routes/health.routes';
import { authRouter } from './routes/auth.routes';
import { eventRouter } from './routes/event.routes';
import { bookingRouter } from './routes/booking.routes';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json());

  app.use('/api', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/events', eventRouter);
  app.use('/api/bookings', bookingRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

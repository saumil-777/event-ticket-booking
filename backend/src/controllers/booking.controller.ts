import { NextFunction, Request, Response } from 'express';
import { bookingService } from '../services/booking.service';
import { BookTicketsInput } from '../validators/booking.validator';

export async function bookEvent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { tickets } = req.body as BookTicketsInput;
    const booking = await bookingService.bookTickets(
      req.user!.userId,
      String(req.params.id),
      tickets
    );
    res.status(201).json({ booking });
  } catch (error) {
    next(error);
  }
}

export async function getMyBookings(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const bookings = await bookingService.getMyBookings(req.user!.userId);
    res.status(200).json({ bookings });
  } catch (error) {
    next(error);
  }
}

export async function cancelBooking(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const booking = await bookingService.cancelBooking(
      req.user!.userId,
      String(req.params.id)
    );
    res.status(200).json({ booking });
  } catch (error) {
    next(error);
  }
}

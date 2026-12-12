import { NextFunction, Request, Response } from 'express';
import { eventService } from '../services/event.service';
import {
  AddSeatsInput,
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput
} from '../validators/event.validator';

export async function createEvent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const event = await eventService.createEvent(req.body as CreateEventInput);
    res.status(201).json({ event });
  } catch (error) {
    next(error);
  }
}

export async function listEvents(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const events = await eventService.listUpcomingEvents();
    res.status(200).json({ events });
  } catch (error) {
    next(error);
  }
}

export async function searchEvents(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const filters = (res.locals.validatedQuery ?? {}) as SearchEventsQuery;
    const events = await eventService.searchEvents(filters);
    res.status(200).json({ events });
  } catch (error) {
    next(error);
  }
}

export async function updateEvent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const event = await eventService.updateEvent(
      String(req.params.id),
      req.body as UpdateEventInput
    );
    res.status(200).json({ event });
  } catch (error) {
    next(error);
  }
}

export async function deleteEvent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await eventService.deleteEvent(String(req.params.id));
    res.status(200).json({ message: 'Event deleted successfully' });
  } catch (error) {
    next(error);
  }
}

export async function addSeats(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { seats } = req.body as AddSeatsInput;
    const event = await eventService.addSeats(String(req.params.id), seats);
    res.status(200).json({ event });
  } catch (error) {
    next(error);
  }
}

import { Event } from '@prisma/client';
import { prisma } from '../config/prisma';
import { eventRepository, EventRepository, UpdateEventRecordInput } from '../repositories/event.repository';
import { ConflictError, NotFoundError } from '../types/errors';
import {
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput
} from '../validators/event.validator';

export class EventService {
  constructor(private readonly events: EventRepository = eventRepository) {}

  async createEvent(input: CreateEventInput): Promise<Event> {
    return this.events.create({
      eventCode: input.eventCode,
      name: input.name,
      venue: input.venue,
      category: input.category,
      dateTime: new Date(input.dateTime),
      ticketPrice: input.ticketPrice,
      availableSeats: input.availableSeats
    });
  }

  async listUpcomingEvents(): Promise<Event[]> {
    return this.events.findUpcoming(new Date());
  }

  async searchEvents(filters: SearchEventsQuery): Promise<Event[]> {
    return this.events.search(filters);
  }

  async updateEvent(id: string, input: UpdateEventInput): Promise<Event> {
    return prisma.$transaction(async (tx) => {
      const exists = await this.events.lockById(tx, id);
      if (!exists) {
        throw new NotFoundError('Event not found');
      }

      const updateData: UpdateEventRecordInput = {
        ...(input.eventCode !== undefined ? { eventCode: input.eventCode } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.venue !== undefined ? { venue: input.venue } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.dateTime !== undefined ? { dateTime: new Date(input.dateTime) } : {}),
        ...(input.ticketPrice !== undefined ? { ticketPrice: input.ticketPrice } : {})
      };

      if (input.availableSeats !== undefined) {
        const bookedSeats = await this.events.getConfirmedBookedSeats(id, tx);
        if (input.availableSeats < bookedSeats) {
          throw new ConflictError('Capacity cannot be reduced below already-booked seats');
        }
        updateData.availableSeats = input.availableSeats;
      }

      return this.events.update(id, updateData, tx);
    });
  }

  async deleteEvent(id: string): Promise<void> {
    await prisma.$transaction(async (tx) => {
      const exists = await this.events.lockById(tx, id);
      if (!exists) {
        throw new NotFoundError('Event not found');
      }

      const existingBookings = await this.events.hasBookings(id, tx);
      if (existingBookings) {
        throw new ConflictError('Cannot delete an event with existing booking history');
      }

      await this.events.delete(id, tx);
    });
  }

  async addSeats(id: string, seats: number): Promise<Event> {
    const existing = await this.events.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    return this.events.addSeats(id, seats);
  }
}

export const eventService = new EventService();

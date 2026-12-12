import { Event, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { SearchEventsQuery } from '../validators/event.validator';

export interface CreateEventRecordInput {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  availableSeats: number;
}

export type UpdateEventRecordInput = Partial<CreateEventRecordInput>;

export class EventRepository {
  async create(data: CreateEventRecordInput): Promise<Event> {
    return prisma.event.create({ data });
  }

  async findById(id: string): Promise<Event | null> {
    return prisma.event.findUnique({ where: { id } });
  }

  async lockById(tx: Prisma.TransactionClient, id: string): Promise<boolean> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id
      FROM events
      WHERE id = ${id}
      FOR UPDATE
    `;

    return rows.length > 0;
  }

  async findUpcoming(now: Date): Promise<Event[]> {
    return prisma.event.findMany({
      where: {
        dateTime: { gte: now }
      },
      orderBy: { dateTime: 'asc' }
    });
  }

  async search(filters: SearchEventsQuery): Promise<Event[]> {
    const where: Prisma.EventWhereInput = {};

    if (filters.name) {
      where.name = { contains: filters.name, mode: 'insensitive' };
    }
    if (filters.venue) {
      where.venue = { contains: filters.venue, mode: 'insensitive' };
    }
    if (filters.category) {
      where.category = { contains: filters.category, mode: 'insensitive' };
    }
    if (filters.startDate || filters.endDate) {
      where.dateTime = {
        ...(filters.startDate ? { gte: new Date(filters.startDate) } : {}),
        ...(filters.endDate ? { lte: new Date(filters.endDate) } : {})
      };
    }
    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      where.ticketPrice = {
        ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}),
        ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {})
      };
    }

    return prisma.event.findMany({
      where,
      orderBy: { dateTime: 'asc' }
    });
  }

  async getConfirmedBookedSeats(
    eventId: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<number> {
    const aggregate = await tx.booking.aggregate({
      where: {
        eventId,
        status: 'CONFIRMED'
      },
      _sum: {
        tickets: true
      }
    });

    return aggregate._sum.tickets ?? 0;
  }

  async hasBookings(
    eventId: string,
    tx: Prisma.TransactionClient = prisma
  ): Promise<boolean> {
    const count = await tx.booking.count({
      where: {
        eventId
      }
    });

    return count > 0;
  }

  async update(
    id: string,
    data: UpdateEventRecordInput,
    tx: Prisma.TransactionClient = prisma
  ): Promise<Event> {
    return tx.event.update({
      where: { id },
      data
    });
  }

  async delete(id: string, tx: Prisma.TransactionClient = prisma): Promise<Event> {
    return tx.event.delete({ where: { id } });
  }

  async addSeats(id: string, seats: number): Promise<Event> {
    return prisma.event.update({
      where: { id },
      data: {
        availableSeats: {
          increment: seats
        }
      }
    });
  }
}

export const eventRepository = new EventRepository();

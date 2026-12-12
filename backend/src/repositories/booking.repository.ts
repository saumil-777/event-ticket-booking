import { Booking, BookingStatus, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

export interface LockedEventForBooking {
  id: string;
  dateTime: Date;
  ticketPrice: number;
  availableSeats: number;
}

export interface LockedEventForCancellation {
  id: string;
  dateTime: Date;
}

export interface LockedBooking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  status: BookingStatus;
}

export interface CreateBookingRecordInput {
  userId: string;
  eventId: string;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
}

export class BookingRepository {
  async lockEventForBooking(
    tx: Prisma.TransactionClient,
    eventId: string
  ): Promise<LockedEventForBooking | null> {
    const rows = await tx.$queryRaw<LockedEventForBooking[]>`
      SELECT
        id,
        date_time AS "dateTime",
        ticket_price AS "ticketPrice",
        available_seats AS "availableSeats"
      FROM events
      WHERE id = ${eventId}
      FOR UPDATE
    `;

    return rows[0] ?? null;
  }

  async findEventIdByBookingId(
    tx: Prisma.TransactionClient,
    bookingId: string
  ): Promise<string | null> {
    const row = await tx.booking.findUnique({
      where: { id: bookingId },
      select: { eventId: true }
    });

    return row?.eventId ?? null;
  }

  async lockEventForCancellation(
    tx: Prisma.TransactionClient,
    eventId: string
  ): Promise<LockedEventForCancellation | null> {
    const rows = await tx.$queryRaw<LockedEventForCancellation[]>`
      SELECT
        id,
        date_time AS "dateTime"
      FROM events
      WHERE id = ${eventId}
      FOR UPDATE
    `;

    return rows[0] ?? null;
  }

  async lockBookingById(
    tx: Prisma.TransactionClient,
    bookingId: string
  ): Promise<LockedBooking | null> {
    const rows = await tx.$queryRaw<LockedBooking[]>`
      SELECT
        id,
        user_id AS "userId",
        event_id AS "eventId",
        tickets,
        status
      FROM bookings
      WHERE id = ${bookingId}
      FOR UPDATE
    `;

    return rows[0] ?? null;
  }

  async decrementEventSeats(
    tx: Prisma.TransactionClient,
    eventId: string,
    tickets: number
  ): Promise<void> {
    await tx.event.update({
      where: { id: eventId },
      data: {
        availableSeats: {
          decrement: tickets
        }
      }
    });
  }

  async incrementEventSeats(
    tx: Prisma.TransactionClient,
    eventId: string,
    tickets: number
  ): Promise<void> {
    await tx.event.update({
      where: { id: eventId },
      data: {
        availableSeats: {
          increment: tickets
        }
      }
    });
  }

  async createBooking(
    tx: Prisma.TransactionClient,
    data: CreateBookingRecordInput
  ): Promise<Booking> {
    return tx.booking.create({
      data: {
        userId: data.userId,
        eventId: data.eventId,
        tickets: data.tickets,
        unitPrice: data.unitPrice,
        totalPrice: data.totalPrice,
        status: 'CONFIRMED'
      }
    });
  }

  async markBookingCancelled(
    tx: Prisma.TransactionClient,
    bookingId: string
  ): Promise<Booking> {
    return tx.booking.update({
      where: { id: bookingId },
      data: {
        status: 'CANCELLED'
      }
    });
  }

  async findByUserIdWithEvent(userId: string) {
    return prisma.booking.findMany({
      where: { userId },
      include: {
        event: {
          select: {
            id: true,
            eventCode: true,
            name: true,
            venue: true,
            category: true,
            dateTime: true,
            ticketPrice: true,
            availableSeats: true
          }
        }
      },
      orderBy: { bookedAt: 'desc' }
    });
  }
}

export const bookingRepository = new BookingRepository();

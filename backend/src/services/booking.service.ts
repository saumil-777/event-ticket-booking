import { Booking } from '@prisma/client';
import { prisma } from '../config/prisma';
import { bookingRepository, BookingRepository } from '../repositories/booking.repository';
import { ConflictError, ForbiddenError, NotFoundError } from '../types/errors';

export class BookingService {
  constructor(private readonly bookings: BookingRepository = bookingRepository) {}

  async bookTickets(userId: string, eventId: string, tickets: number): Promise<Booking> {
    return prisma.$transaction(async (tx) => {
      const event = await this.bookings.lockEventForBooking(tx, eventId);
      if (!event) {
        throw new NotFoundError('Event not found');
      }

      if (new Date(event.dateTime).getTime() <= Date.now()) {
        throw new ConflictError('Cannot book tickets for an event that has already started');
      }

      if (event.availableSeats < tickets) {
        throw new ConflictError('Insufficient available seats');
      }

      const unitPrice = event.ticketPrice;
      const totalPrice = unitPrice * tickets;

      await this.bookings.decrementEventSeats(tx, event.id, tickets);

      return this.bookings.createBooking(tx, {
        userId,
        eventId: event.id,
        tickets,
        unitPrice,
        totalPrice
      });
    });
  }

  async getMyBookings(userId: string) {
    return this.bookings.findByUserIdWithEvent(userId);
  }

  async cancelBooking(userId: string, bookingId: string): Promise<Booking> {
    return prisma.$transaction(async (tx) => {
      const eventId = await this.bookings.findEventIdByBookingId(tx, bookingId);
      if (!eventId) {
        throw new NotFoundError('Booking not found');
      }

      // Consistent lock ordering: Event -> Booking prevents deadlocks with booking/event updates
      const event = await this.bookings.lockEventForCancellation(tx, eventId);
      if (!event) {
        throw new NotFoundError('Event not found');
      }

      const booking = await this.bookings.lockBookingById(tx, bookingId);
      if (!booking) {
        throw new NotFoundError('Booking not found');
      }

      if (booking.userId !== userId) {
        throw new ForbiddenError('You can only cancel your own bookings');
      }

      if (booking.status === 'CANCELLED') {
        throw new ConflictError('Booking is already cancelled');
      }

      if (new Date(event.dateTime).getTime() <= Date.now()) {
        throw new ConflictError('Cannot cancel booking after the event has started');
      }

      await this.bookings.incrementEventSeats(tx, event.id, booking.tickets);
      return this.bookings.markBookingCancelled(tx, booking.id);
    });
  }
}

export const bookingService = new BookingService();

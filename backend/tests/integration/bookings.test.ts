import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app';
import { resetTestDatabase, testPrisma } from '../helpers/db';
import { createTestUserWithToken } from '../helpers/auth';

const NON_EXISTENT_ID = '00000000-0000-4000-8000-000000000000';

function futureDate(daysFromNow: number): Date {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
}

function pastDate(daysAgo: number): Date {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
}

describe('Ticket Booking & Cancellation API', () => {
  const app = createApp();
  let userToken: string;
  let userId: string;
  let otherUserToken: string;
  let otherUserId: string;
  let adminToken: string;
  let adminId: string;

  beforeEach(async () => {
    await resetTestDatabase();
    const user = await createTestUserWithToken({ role: 'USER', email: 'booker@example.com' });
    const otherUser = await createTestUserWithToken({ role: 'USER', email: 'other@example.com' });
    const admin = await createTestUserWithToken({ role: 'ADMIN', email: 'admin@example.com' });

    userToken = user.token;
    userId = user.user.id;
    otherUserToken = otherUser.token;
    otherUserId = otherUser.user.id;
    adminToken = admin.token;
    adminId = admin.user.id;
  });

  afterAll(async () => {
    await resetTestDatabase();
    await testPrisma.$disconnect();
  });

  describe('POST /api/events/:id/book', () => {
    let eventId: string;

    beforeEach(async () => {
      const event = await testPrisma.event.create({
        data: {
          eventCode: 'EVT-BOOK-1',
          name: 'Symphony Night',
          venue: 'Concert Hall',
          category: 'Music',
          dateTime: futureDate(10),
          ticketPrice: 1500,
          availableSeats: 10
        }
      });
      eventId = event.id;
    });

    it('returns HTTP 401 when token is missing or invalid', async () => {
      const missingRes = await request(app)
        .post(`/api/events/${eventId}/book`)
        .send({ tickets: 2 });
      expect(missingRes.status).toBe(401);
      expect(missingRes.body.error.code).toBe('UNAUTHORIZED');

      const invalidRes = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', 'Bearer invalid.jwt.token')
        .send({ tickets: 2 });
      expect(invalidRes.status).toBe(401);
      expect(invalidRes.body.error.code).toBe('UNAUTHORIZED');
    });

    it('allows an authenticated USER to book tickets, snapshots prices, and decrements availableSeats', async () => {
      const response = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(response.status).toBe(201);
      expect(response.body.booking).toMatchObject({
        id: expect.any(String),
        userId,
        eventId,
        tickets: 3,
        unitPrice: 1500,
        totalPrice: 4500,
        status: 'CONFIRMED'
      });
      expect(typeof response.body.booking.bookedAt).toBe('string');
      expect(Number.isNaN(new Date(response.body.booking.bookedAt).getTime())).toBe(false);

      const updatedEvent = await testPrisma.event.findUnique({ where: { id: eventId } });
      expect(updatedEvent?.availableSeats).toBe(7);

      const savedBooking = await testPrisma.booking.findUnique({
        where: { id: response.body.booking.id }
      });
      expect(savedBooking).not.toBeNull();
      expect(savedBooking?.unitPrice).toBe(1500);
      expect(savedBooking?.totalPrice).toBe(4500);
      expect(savedBooking?.status).toBe('CONFIRMED');
    });

    it('allows an authenticated ADMIN to book tickets as a normal customer', async () => {
      const response = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ tickets: 2 });

      expect(response.status).toBe(201);
      expect(response.body.booking.userId).toBe(adminId);
      expect(response.body.booking.tickets).toBe(2);
    });

    it('rejects missing, zero, negative, and fractional tickets with HTTP 400', async () => {
      for (const payload of [{}, { tickets: 0 }, { tickets: -2 }, { tickets: 1.5 }]) {
        const response = await request(app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send(payload);

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('rejects booking when requested tickets exceed availableSeats (HTTP 409)', async () => {
      const response = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 11 });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('CONFLICT');

      const unchangedEvent = await testPrisma.event.findUnique({ where: { id: eventId } });
      expect(unchangedEvent?.availableSeats).toBe(10);
    });

    it('rejects booking for a sold-out event (HTTP 409)', async () => {
      await testPrisma.event.update({
        where: { id: eventId },
        data: { availableSeats: 0 }
      });

      const response = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('CONFLICT');
    });

    it('returns event-specific HTTP 404 for nonexistent event', async () => {
      const response = await request(app)
        .post(`/api/events/${NON_EXISTENT_ID}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        error: {
          code: 'NOT_FOUND',
          message: 'Event not found'
        }
      });
    });

    it('rejects booking for a past or already-started event (HTTP 409)', async () => {
      const pastEvent = await testPrisma.event.create({
        data: {
          eventCode: 'EVT-PAST-BOOK',
          name: 'Already Started Show',
          venue: 'Old Theater',
          category: 'Drama',
          dateTime: pastDate(1),
          ticketPrice: 1000,
          availableSeats: 20
        }
      });

      const response = await request(app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('CONFLICT');
    });

    it('preserves historical unitPrice and totalPrice if event ticketPrice changes later', async () => {
      const bookRes = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });
      expect(bookRes.status).toBe(201);

      const updateRes = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 2500 });
      expect(updateRes.status).toBe(200);

      const stored = await testPrisma.booking.findUnique({
        where: { id: bookRes.body.booking.id }
      });
      expect(stored?.unitPrice).toBe(1500);
      expect(stored?.totalPrice).toBe(3000);

      const myBookingsRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);
      expect(myBookingsRes.status).toBe(200);
      expect(myBookingsRes.body.bookings[0]).toMatchObject({
        id: bookRes.body.booking.id,
        unitPrice: 1500,
        totalPrice: 3000
      });
    });

    it('prevents overselling under concurrent bookings for the last available seat', async () => {
      const singleSeatEvent = await testPrisma.event.create({
        data: {
          eventCode: 'EVT-LAST-SEAT',
          name: 'Exclusive Show',
          venue: 'Small Club',
          category: 'Comedy',
          dateTime: futureDate(7),
          ticketPrice: 2000,
          availableSeats: 1
        }
      });

      const [resA, resB] = await Promise.all([
        request(app)
          .post(`/api/events/${singleSeatEvent.id}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: 1 }),
        request(app)
          .post(`/api/events/${singleSeatEvent.id}/book`)
          .set('Authorization', `Bearer ${otherUserToken}`)
          .send({ tickets: 1 })
      ]);

      const statuses = [resA.status, resB.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409]);

      const conflictRes = resA.status === 409 ? resA : resB;
      expect(conflictRes.body.error.code).toBe('CONFLICT');

      const confirmedCount = await testPrisma.booking.count({
        where: { eventId: singleSeatEvent.id, status: 'CONFIRMED' }
      });
      expect(confirmedCount).toBe(1);

      const finalEvent = await testPrisma.event.findUnique({
        where: { id: singleSeatEvent.id }
      });
      expect(finalEvent?.availableSeats).toBe(0);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns HTTP 401 when unauthenticated', async () => {
      const response = await request(app).get('/api/bookings/me');
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns empty bookings array when user has no bookings', async () => {
      const response = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ bookings: [] });
    });

    it('returns only the authenticated user bookings (including CANCELLED) with event details', async () => {
      const event = await testPrisma.event.create({
        data: {
          eventCode: 'EVT-MY-BOOKINGS',
          name: 'Tech Expo',
          venue: 'Convention Center',
          category: 'Technology',
          dateTime: futureDate(14),
          ticketPrice: 1200,
          availableSeats: 50
        }
      });

      await testPrisma.booking.create({
        data: {
          userId,
          eventId: event.id,
          tickets: 2,
          unitPrice: 1200,
          totalPrice: 2400,
          status: 'CONFIRMED'
        }
      });

      await testPrisma.booking.create({
        data: {
          userId,
          eventId: event.id,
          tickets: 1,
          unitPrice: 1200,
          totalPrice: 1200,
          status: 'CANCELLED'
        }
      });

      await testPrisma.booking.create({
        data: {
          userId: otherUserId,
          eventId: event.id,
          tickets: 4,
          unitPrice: 1200,
          totalPrice: 4800,
          status: 'CONFIRMED'
        }
      });

      const response = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.bookings).toHaveLength(2);
      for (const b of response.body.bookings) {
        expect(b.userId).toBe(userId);
        expect(b.event).toMatchObject({
          id: event.id,
          eventCode: 'EVT-MY-BOOKINGS',
          name: 'Tech Expo',
          venue: 'Convention Center',
          category: 'Technology'
        });
      }
      const statuses = response.body.bookings.map((b: { status: string }) => b.status);
      expect(statuses).toContain('CONFIRMED');
      expect(statuses).toContain('CANCELLED');
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    let eventId: string;
    let bookingId: string;

    beforeEach(async () => {
      const event = await testPrisma.event.create({
        data: {
          eventCode: 'EVT-CANCEL-1',
          name: 'Opera Gala',
          venue: 'Royal Opera House',
          category: 'Arts',
          dateTime: futureDate(15),
          ticketPrice: 3000,
          availableSeats: 17
        }
      });
      eventId = event.id;

      const booking = await testPrisma.booking.create({
        data: {
          userId,
          eventId,
          tickets: 3,
          unitPrice: 3000,
          totalPrice: 9000,
          status: 'CONFIRMED'
        }
      });
      bookingId = booking.id;
    });

    it('returns HTTP 401 when unauthenticated', async () => {
      const response = await request(app).post(`/api/bookings/${bookingId}/cancel`);
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('allows the booking owner to cancel a CONFIRMED booking and restores availableSeats', async () => {
      const response = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.booking).toMatchObject({
        id: bookingId,
        status: 'CANCELLED',
        tickets: 3,
        unitPrice: 3000,
        totalPrice: 9000
      });

      const updatedEvent = await testPrisma.event.findUnique({ where: { id: eventId } });
      expect(updatedEvent?.availableSeats).toBe(20);

      const savedBooking = await testPrisma.booking.findUnique({ where: { id: bookingId } });
      expect(savedBooking).not.toBeNull();
      expect(savedBooking?.status).toBe('CANCELLED');
    });

    it('forbids another user (including ADMIN) from cancelling someone else booking (HTTP 403)', async () => {
      const otherUserRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${otherUserToken}`);
      expect(otherUserRes.status).toBe(403);
      expect(otherUserRes.body.error.code).toBe('FORBIDDEN');

      const adminRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminRes.status).toBe(403);
      expect(adminRes.body.error.code).toBe('FORBIDDEN');
    });

    it('returns booking-specific HTTP 404 for nonexistent booking', async () => {
      const response = await request(app)
        .post(`/api/bookings/${NON_EXISTENT_ID}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        error: {
          code: 'NOT_FOUND',
          message: 'Booking not found'
        }
      });
    });

    it('rejects cancelling an already-cancelled booking (HTTP 409) without restoring seats twice', async () => {
      await testPrisma.booking.update({
        where: { id: bookingId },
        data: { status: 'CANCELLED' }
      });

      const response = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('CONFLICT');

      const unchangedEvent = await testPrisma.event.findUnique({ where: { id: eventId } });
      expect(unchangedEvent?.availableSeats).toBe(17);
    });

    it('rejects cancellation after the event has started (HTTP 409)', async () => {
      const startedEvent = await testPrisma.event.create({
        data: {
          eventCode: 'EVT-STARTED-CANCEL',
          name: 'Started Event',
          venue: 'Hall B',
          category: 'Music',
          dateTime: pastDate(1),
          ticketPrice: 1000,
          availableSeats: 10
        }
      });

      const startedBooking = await testPrisma.booking.create({
        data: {
          userId,
          eventId: startedEvent.id,
          tickets: 2,
          unitPrice: 1000,
          totalPrice: 2000,
          status: 'CONFIRMED'
        }
      });

      const response = await request(app)
        .post(`/api/bookings/${startedBooking.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('CONFLICT');

      const unchangedBooking = await testPrisma.booking.findUnique({
        where: { id: startedBooking.id }
      });
      expect(unchangedBooking?.status).toBe('CONFIRMED');
    });

    it('restores seats exactly once under concurrent cancellation requests for the same booking', async () => {
      const [resA, resB] = await Promise.all([
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${userToken}`),
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${userToken}`)
      ]);

      const statuses = [resA.status, resB.status].sort((a, b) => a - b);
      expect(statuses).toEqual([200, 409]);

      const finalEvent = await testPrisma.event.findUnique({ where: { id: eventId } });
      expect(finalEvent?.availableSeats).toBe(20);

      const finalBooking = await testPrisma.booking.findUnique({ where: { id: bookingId } });
      expect(finalBooking?.status).toBe('CANCELLED');
    });
  });

  describe('Event-Management & Booking Concurrency', () => {
    it('serializes concurrent DELETE /api/events/:id and POST /api/events/:id/book without 500 errors', async () => {
      const event = await testPrisma.event.create({
        data: {
          eventCode: 'EVT-DEL-RACE',
          name: 'Race Event',
          venue: 'Arena',
          category: 'Music',
          dateTime: futureDate(10),
          ticketPrice: 1000,
          availableSeats: 5
        }
      });

      const [deleteRes, bookRes] = await Promise.all([
        request(app)
          .delete(`/api/events/${event.id}`)
          .set('Authorization', `Bearer ${adminToken}`),
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: 1 })
      ]);

      const pair = `${deleteRes.status}:${bookRes.status}`;
      expect(['200:404', '409:201']).toContain(pair);
    });

    it('serializes concurrent PUT /api/events/:id and POST /api/events/:id/book cleanly', async () => {
      const event = await testPrisma.event.create({
        data: {
          eventCode: 'EVT-UPD-RACE',
          name: 'Update Race Event',
          venue: 'Arena',
          category: 'Music',
          dateTime: futureDate(10),
          ticketPrice: 1000,
          availableSeats: 10
        }
      });

      const [updateRes, bookRes] = await Promise.all([
        request(app)
          .put(`/api/events/${event.id}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ name: 'Updated Race Event', availableSeats: 10 }),
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: 1 })
      ]);

      expect(updateRes.status).toBe(200);
      expect(bookRes.status).toBe(201);
    });
  });
});

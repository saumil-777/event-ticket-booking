import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app';
import { resetTestDatabase, testPrisma } from '../helpers/db';
import { createTestUserWithToken } from '../helpers/auth';

const NON_EXISTENT_ID = '00000000-0000-4000-8000-000000000000';

function futureIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('Event Management API (/api/events)', () => {
  const app = createApp();
  let adminToken: string;
  let userToken: string;
  let userId: string;

  beforeEach(async () => {
    await resetTestDatabase();
    const admin = await createTestUserWithToken({ role: 'ADMIN', email: 'admin@example.com' });
    const regularUser = await createTestUserWithToken({ role: 'USER', email: 'user@example.com' });
    adminToken = admin.token;
    userToken = regularUser.token;
    userId = regularUser.user.id;
  });

  afterAll(async () => {
    await resetTestDatabase();
    await testPrisma.$disconnect();
  });

  describe('POST /api/events', () => {
    const validEventPayload = () => ({
      eventCode: 'EVT-CONF-2027',
      name: 'TypeScript Summit',
      venue: 'Bengaluru Convention Center',
      category: 'Technology',
      dateTime: futureIso(30),
      ticketPrice: 2500,
      availableSeats: 150
    });

    it('returns HTTP 401 for unauthenticated requests', async () => {
      const response = await request(app).post('/api/events').send(validEventPayload());

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns HTTP 403 when a USER attempts to create an event', async () => {
      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(validEventPayload());

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('FORBIDDEN');
    });

    it('allows ADMIN to create an event with HTTP 201 and exact seat count', async () => {
      const payload = validEventPayload();
      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      expect(response.status).toBe(201);
      expect(response.body.event).toMatchObject({
        id: expect.any(String),
        eventCode: payload.eventCode,
        name: payload.name,
        venue: payload.venue,
        category: payload.category,
        ticketPrice: payload.ticketPrice,
        availableSeats: payload.availableSeats
      });

      const saved = await testPrisma.event.findUnique({ where: { id: response.body.event.id } });
      expect(saved).not.toBeNull();
      expect(saved?.availableSeats).toBe(150);
    });

    it('rejects missing or invalid fields with HTTP 400', async () => {
      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: '' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects past event dates with HTTP 400', async () => {
      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...validEventPayload(),
          dateTime: pastIso(2)
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects negative prices and zero/negative capacities with HTTP 400', async () => {
      const negativePriceRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...validEventPayload(),
          ticketPrice: -100
        });

      expect(negativePriceRes.status).toBe(400);
      expect(negativePriceRes.body.error.code).toBe('VALIDATION_ERROR');

      const zeroSeatsRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...validEventPayload(),
          eventCode: 'EVT-ZERO-SEATS',
          availableSeats: 0
        });

      expect(zeroSeatsRes.status).toBe(400);
      expect(zeroSeatsRes.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects duplicate event codes with HTTP 409', async () => {
      await testPrisma.event.create({
        data: validEventPayload()
      });

      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validEventPayload());

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('CONFLICT');
    });
  });

  describe('GET /api/events', () => {
    it('returns upcoming events publicly and excludes past events', async () => {
      await testPrisma.event.createMany({
        data: [
          {
            eventCode: 'EVT-PAST',
            name: 'Past Concert',
            venue: 'Old Hall',
            category: 'Music',
            dateTime: pastIso(5),
            ticketPrice: 1000,
            availableSeats: 50
          },
          {
            eventCode: 'EVT-UPCOMING-1',
            name: 'Future Rock Show',
            venue: 'Arena A',
            category: 'Music',
            dateTime: futureIso(10),
            ticketPrice: 1500,
            availableSeats: 100
          },
          {
            eventCode: 'EVT-UPCOMING-2',
            name: 'AI Workshop',
            venue: 'Tech Hub',
            category: 'Technology',
            dateTime: futureIso(20),
            ticketPrice: 3000,
            availableSeats: 40
          }
        ]
      });

      const response = await request(app).get('/api/events');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body.events)).toBe(true);
      expect(response.body.events).toHaveLength(2);
      const codes = response.body.events.map((e: { eventCode: string }) => e.eventCode);
      expect(codes).not.toContain('EVT-PAST');
      expect(codes).toContain('EVT-UPCOMING-1');
      expect(codes).toContain('EVT-UPCOMING-2');
    });

    it('returns HTTP 200 with an empty array when no upcoming events exist', async () => {
      const response = await request(app).get('/api/events');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ events: [] });
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      await testPrisma.event.createMany({
        data: [
          {
            eventCode: 'SRCH-1',
            name: 'Indie Rock Night',
            venue: 'Mumbai Amphitheater',
            category: 'Music',
            dateTime: futureIso(5),
            ticketPrice: 1200,
            availableSeats: 80
          },
          {
            eventCode: 'SRCH-2',
            name: 'Cloud Architecture Conf',
            venue: 'Bengaluru Tech Park',
            category: 'Technology',
            dateTime: futureIso(15),
            ticketPrice: 5000,
            availableSeats: 200
          },
          {
            eventCode: 'SRCH-3',
            name: 'Jazz Evening',
            venue: 'Mumbai Blue Frog',
            category: 'Music',
            dateTime: futureIso(25),
            ticketPrice: 2500,
            availableSeats: 60
          }
        ]
      });
    });

    it('searches by event name', async () => {
      const response = await request(app).get('/api/events/search').query({ name: 'rock' });

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
      expect(response.body.events[0].eventCode).toBe('SRCH-1');
    });

    it('searches by venue', async () => {
      const response = await request(app).get('/api/events/search').query({ venue: 'Mumbai' });

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(2);
    });

    it('searches by category', async () => {
      const response = await request(app).get('/api/events/search').query({ category: 'Technology' });

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
      expect(response.body.events[0].eventCode).toBe('SRCH-2');
    });

    it('filters by date range', async () => {
      const response = await request(app).get('/api/events/search').query({
        startDate: futureIso(10),
        endDate: futureIso(20)
      });

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
      expect(response.body.events[0].eventCode).toBe('SRCH-2');
    });

    it('filters by minimum and maximum ticket price', async () => {
      const response = await request(app).get('/api/events/search').query({
        minPrice: 1500,
        maxPrice: 3000
      });

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
      expect(response.body.events[0].eventCode).toBe('SRCH-3');
    });

    it('combines multiple filters and handles empty search results', async () => {
      const matchRes = await request(app).get('/api/events/search').query({
        venue: 'Mumbai',
        category: 'Music',
        minPrice: 2000
      });

      expect(matchRes.status).toBe(200);
      expect(matchRes.body.events).toHaveLength(1);
      expect(matchRes.body.events[0].eventCode).toBe('SRCH-3');

      const emptyRes = await request(app).get('/api/events/search').query({
        name: 'Nonexistent Show'
      });

      expect(emptyRes.status).toBe(200);
      expect(emptyRes.body).toEqual({ events: [] });
    });

    it('validates malformed filter values and invalid date or price ranges with HTTP 400', async () => {
      const badPrice = await request(app).get('/api/events/search').query({ minPrice: 'abc' });
      expect(badPrice.status).toBe(400);
      expect(badPrice.body.error.code).toBe('VALIDATION_ERROR');

      const invertedPrice = await request(app)
        .get('/api/events/search')
        .query({ minPrice: 5000, maxPrice: 1000 });
      expect(invertedPrice.status).toBe(400);
      expect(invertedPrice.body.error.code).toBe('VALIDATION_ERROR');

      const badDateRange = await request(app).get('/api/events/search').query({
        startDate: futureIso(20),
        endDate: futureIso(10)
      });
      expect(badDateRange.status).toBe(400);
      expect(badDateRange.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('PUT /api/events/:id', () => {
    let eventId: string;

    beforeEach(async () => {
      const event = await testPrisma.event.create({
        data: {
          eventCode: 'EVT-EDIT-1',
          name: 'Original Name',
          venue: 'Original Venue',
          category: 'Music',
          dateTime: futureIso(15),
          ticketPrice: 2000,
          availableSeats: 50
        }
      });
      eventId = event.id;
    });

    it('returns HTTP 401 for unauthenticated requests', async () => {
      const response = await request(app).put(`/api/events/${eventId}`).send({ name: 'New Name' });
      expect(response.status).toBe(401);
    });

    it('returns HTTP 403 for non-admin USER', async () => {
      const response = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'New Name' });

      expect(response.status).toBe(403);
    });

    it('allows ADMIN to update editable event fields', async () => {
      const response = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Updated Name',
          venue: 'Updated Venue',
          ticketPrice: 3500
        });

      expect(response.status).toBe(200);
      expect(response.body.event).toMatchObject({
        id: eventId,
        name: 'Updated Name',
        venue: 'Updated Venue',
        ticketPrice: 3500
      });
    });

    it('returns HTTP 404 for nonexistent event', async () => {
      const response = await request(app)
        .put(`/api/events/${NON_EXISTENT_ID}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Updated Name' });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        error: {
          code: 'NOT_FOUND',
          message: 'Event not found'
        }
      });
    });

    it('returns HTTP 409 when updating to a duplicate eventCode', async () => {
      await testPrisma.event.create({
        data: {
          eventCode: 'EVT-OTHER',
          name: 'Other Event',
          venue: 'Other Venue',
          category: 'Arts',
          dateTime: futureIso(20),
          ticketPrice: 1000,
          availableSeats: 30
        }
      });

      const response = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'EVT-OTHER' });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('CONFLICT');
    });

    it('rejects invalid updates with HTTP 400', async () => {
      const response = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: -50 });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('prevents reducing capacity below already-booked seats', async () => {
      await testPrisma.booking.create({
        data: {
          userId,
          eventId,
          tickets: 10,
          unitPrice: 2000,
          totalPrice: 20000,
          status: 'CONFIRMED'
        }
      });
      await testPrisma.event.update({
        where: { id: eventId },
        data: { availableSeats: 40 }
      });

      const response = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ availableSeats: 5 });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('CONFLICT');
    });

    it('keeps availableSeats consistent when updating with remaining seats (70) while 30 confirmed seats exist', async () => {
      const largeEvent = await testPrisma.event.create({
        data: {
          eventCode: 'EVT-SEAT-CONSISTENCY',
          name: 'Large Concert',
          venue: 'Grand Arena',
          category: 'Music',
          dateTime: futureIso(20),
          ticketPrice: 1500,
          availableSeats: 70
        }
      });

      await testPrisma.booking.create({
        data: {
          userId,
          eventId: largeEvent.id,
          tickets: 30,
          unitPrice: 1500,
          totalPrice: 45000,
          status: 'CONFIRMED'
        }
      });

      const response = await request(app)
        .put(`/api/events/${largeEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ availableSeats: 70 });

      expect(response.status).toBe(200);
      expect(response.body.event.availableSeats).toBe(70);

      const saved = await testPrisma.event.findUnique({ where: { id: largeEvent.id } });
      expect(saved?.availableSeats).toBe(70);
    });

    it('rejects empty update body {} with HTTP 400 and leaves event unchanged', async () => {
      const response = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: {
          code: 'VALIDATION_ERROR',
          message: expect.any(String),
          details: expect.anything()
        }
      });

      const unchanged = await testPrisma.event.findUnique({ where: { id: eventId } });
      expect(unchanged?.name).toBe('Original Name');
      expect(unchanged?.ticketPrice).toBe(2000);
    });
  });

  describe('DELETE /api/events/:id', () => {
    let eventId: string;

    beforeEach(async () => {
      const event = await testPrisma.event.create({
        data: {
          eventCode: 'EVT-DEL-1',
          name: 'Deletable Event',
          venue: 'Venue X',
          category: 'Comedy',
          dateTime: futureIso(10),
          ticketPrice: 500,
          availableSeats: 20
        }
      });
      eventId = event.id;
    });

    it('forbids non-admin USER with HTTP 403 and unauthenticated with HTTP 401', async () => {
      const unauth = await request(app).delete(`/api/events/${eventId}`);
      expect(unauth.status).toBe(401);

      const userRes = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(userRes.status).toBe(403);
    });

    it('returns HTTP 404 for nonexistent event', async () => {
      const response = await request(app)
        .delete(`/api/events/${NON_EXISTENT_ID}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        error: {
          code: 'NOT_FOUND',
          message: 'Event not found'
        }
      });
    });

    it('prevents deleting an event with active bookings (HTTP 409)', async () => {
      await testPrisma.booking.create({
        data: {
          userId,
          eventId,
          tickets: 2,
          unitPrice: 500,
          totalPrice: 1000,
          status: 'CONFIRMED'
        }
      });

      const response = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('CONFLICT');

      const stillExists = await testPrisma.event.findUnique({ where: { id: eventId } });
      expect(stillExists).not.toBeNull();
    });

    it('allows ADMIN to delete an event without active bookings', async () => {
      const response = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);

      const deleted = await testPrisma.event.findUnique({ where: { id: eventId } });
      expect(deleted).toBeNull();
    });

    it('prevents deleting an event that has cancelled booking history (HTTP 409) and preserves both', async () => {
      const booking = await testPrisma.booking.create({
        data: {
          userId,
          eventId,
          tickets: 2,
          unitPrice: 500,
          totalPrice: 1000,
          status: 'CANCELLED'
        }
      });

      const response = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(409);
      expect(response.body).toEqual({
        error: {
          code: 'CONFLICT',
          message: expect.any(String)
        }
      });

      const eventStillExists = await testPrisma.event.findUnique({ where: { id: eventId } });
      const bookingStillExists = await testPrisma.booking.findUnique({ where: { id: booking.id } });
      expect(eventStillExists).not.toBeNull();
      expect(bookingStillExists).not.toBeNull();
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    let eventId: string;

    beforeEach(async () => {
      const event = await testPrisma.event.create({
        data: {
          eventCode: 'EVT-SEATS-1',
          name: 'Seat Expansion Event',
          venue: 'Main Stadium',
          category: 'Sports',
          dateTime: futureIso(12),
          ticketPrice: 1800,
          availableSeats: 50
        }
      });
      eventId = event.id;
    });

    it('only allows ADMIN to add seats', async () => {
      const unauth = await request(app).post(`/api/events/${eventId}/add-seats`).send({ seats: 10 });
      expect(unauth.status).toBe(401);

      const userRes = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 10 });
      expect(userRes.status).toBe(403);
    });

    it('increases availableSeats by the exact positive integer amount', async () => {
      const response = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 25 });

      expect(response.status).toBe(200);
      expect(response.body.event.availableSeats).toBe(75);

      const updated = await testPrisma.event.findUnique({ where: { id: eventId } });
      expect(updated?.availableSeats).toBe(75);
    });

    it('rejects zero, negative, fractional, or missing seat counts with HTTP 400', async () => {
      for (const payload of [{ seats: 0 }, { seats: -5 }, { seats: 2.5 }, {}]) {
        const response = await request(app)
          .post(`/api/events/${eventId}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send(payload);

        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('returns HTTP 404 for nonexistent event', async () => {
      const response = await request(app)
        .post(`/api/events/${NON_EXISTENT_ID}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 10 });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        error: {
          code: 'NOT_FOUND',
          message: 'Event not found'
        }
      });
    });
  });
});

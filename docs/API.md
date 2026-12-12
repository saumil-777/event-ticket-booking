# API Reference

Base URL (Production): `https://backend-production-3b8a6b1c.up.railway.app/api`  
Base URL (Local): `http://localhost:4000/api`

All monetary values (`ticketPrice`, `unitPrice`, `totalPrice`, `minPrice`, `maxPrice`) are integers in **minor currency units** (for example, `1500` = `$15.00`).  
All timestamps (`dateTime`, `bookedAt`, `createdAt`, `updatedAt`, `timestamp`) are ISO-8601 UTC strings.

---

## Standard Error Format

All error responses return a consistent JSON envelope from [errorHandler.ts](../backend/src/middleware/errorHandler.ts):

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request payload",
    "details": {
      "email": ["Invalid email address"]
    }
  }
}
```

| Status | `error.code` | Typical Cause |
| :--- | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Invalid request body, query parameters, or UUID route parameter (`details` included) |
| `401` | `UNAUTHORIZED` | Missing/malformed `Bearer` token, invalid/expired JWT, deleted user, or invalid login credentials |
| `403` | `FORBIDDEN` | Authenticated user lacks `ADMIN` role or attempts to cancel another user's booking |
| `404` | `NOT_FOUND` | Unknown route, nonexistent event ID, or nonexistent booking ID |
| `409` | `CONFLICT` | Duplicate email/eventCode (`P2002`), insufficient seats, past event, already cancelled booking, or event with booking history |
| `500` | `INTERNAL_SERVER_ERROR` | Unexpected unhandled server error (no stack traces exposed) |

---

## 1. Health

### `GET /api/health`
- **Authentication:** None
- **Authorization:** Public
- **Response (`200 OK`):**
```json
{
  "status": "ok",
  "timestamp": "2026-12-12T23:23:09.983Z"
}
```

---

## 2. Authentication

### `POST /api/auth/register`
- **Authentication:** None
- **Authorization:** Public (always assigns role `USER`; any client-supplied `role` is ignored by Zod stripping/service assignment)
- **Request Body:**
  - `name` (`string`, trimmed, 1–100 chars, required)
  - `email` (`string`, trimmed, lowercased, valid email, required)
  - `password` (`string`, 8–128 chars, required)
- **Example Request:**
```json
{
  "name": "Alex Rivera",
  "email": "alex@example.com",
  "password": "StrongPassword123!"
}
```
- **Response (`201 Created`):**
```json
{
  "user": {
    "id": "b6b8f28d-8e58-4a34-8d6a-0c8e8a4a1234",
    "name": "Alex Rivera",
    "email": "alex@example.com",
    "role": "USER"
  }
}
```
- **Errors:** `400 VALIDATION_ERROR`, `409 CONFLICT` (`An account with this email already exists` or `P2002` `Resource already exists`).

### `POST /api/auth/login`
- **Authentication:** None
- **Authorization:** Public
- **Request Body:**
  - `email` (`string`, trimmed, lowercased, valid email, required)
  - `password` (`string`, min 1 char, required)
- **Response (`200 OK`):**
```json
{
  "token": "<jwt>",
  "user": {
    "id": "b6b8f28d-8e58-4a34-8d6a-0c8e8a4a1234",
    "name": "Alex Rivera",
    "email": "alex@example.com",
    "role": "USER"
  }
}
```
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED` (`Invalid email or password`).

---

## 3. Events (Public Discovery)

### `GET /api/events`
Returns all upcoming events (`dateTime > now`), ordered by `dateTime` ascending.
- **Authentication:** None
- **Authorization:** Public
- **Response (`200 OK`):**
```json
{
  "events": [
    {
      "id": "9f1c2d3e-4a5b-6c7d-8e9f-0a1b2c3d4e5f",
      "eventCode": "TECH-2027",
      "name": "Tech Conference 2027",
      "venue": "Convention Center",
      "category": "Technology",
      "dateTime": "2027-06-15T10:00:00.000Z",
      "ticketPrice": 5000,
      "availableSeats": 120,
      "createdAt": "2026-12-12T20:00:00.000Z",
      "updatedAt": "2026-12-12T20:00:00.000Z"
    }
  ]
}
```

### `GET /api/events/search`
Searches events with optional filters.
- **Authentication:** None
- **Authorization:** Public
- **Query Parameters (all optional):**
  - `name` (`string`, case-insensitive substring)
  - `venue` (`string`, case-insensitive substring)
  - `category` (`string`, case-insensitive substring)
  - `startDate` (`string`, parseable date/ISO-8601)
  - `endDate` (`string`, parseable date/ISO-8601; must be `>= startDate`)
  - `minPrice` (`integer >= 0`, minor units)
  - `maxPrice` (`integer >= 0`, minor units; must be `>= minPrice`)
- **Example:** `GET /api/events/search?category=Music&minPrice=1000&maxPrice=5000`
- **Response (`200 OK`):** `{ "events": [ ... ] }`
- **Errors:** `400 VALIDATION_ERROR` (malformed integers/dates or `minPrice > maxPrice` or `startDate > endDate`).

---

## 4. Bookings (Authenticated Users)

All booking endpoints require `Authorization: Bearer <token>`. The `authenticate` middleware verifies the JWT and loads the current user and role from PostgreSQL.

### `POST /api/events/:id/book`
Atomically reserves seats and creates a `CONFIRMED` booking inside a PostgreSQL transaction using `SELECT ... FOR UPDATE` on the event row.
- **Authentication:** Required (`USER` or `ADMIN`)
- **Route Parameter:** `id` (UUID)
- **Request Body:**
  - `tickets` (`integer >= 1`, required)
- **Example Request:**
```json
{
  "tickets": 2
}
```
- **Response (`201 Created`):**
```json
{
  "booking": {
    "id": "54aff46e-1ab7-4b5d-986d-f57b8a7c13b0",
    "userId": "b6b8f28d-8e58-4a34-8d6a-0c8e8a4a1234",
    "eventId": "9f1c2d3e-4a5b-6c7d-8e9f-0a1b2c3d4e5f",
    "tickets": 2,
    "unitPrice": 5000,
    "totalPrice": 10000,
    "bookedAt": "2026-12-12T22:55:00.000Z",
    "status": "CONFIRMED"
  }
}
```
- **Errors:**
  - `400 VALIDATION_ERROR` (invalid UUID or non-positive/non-integer `tickets`)
  - `401 UNAUTHORIZED`
  - `404 NOT_FOUND` (`Event not found`)
  - `409 CONFLICT` (`Cannot book tickets for an event that has already started` or `Insufficient available seats`)

### `GET /api/bookings/me`
Lists all bookings belonging to the authenticated user, ordered by `bookedAt` descending, with nested `event` details.
- **Authentication:** Required (`USER` or `ADMIN`)
- **Response (`200 OK`):**
```json
{
  "bookings": [
    {
      "id": "54aff46e-1ab7-4b5d-986d-f57b8a7c13b0",
      "userId": "b6b8f28d-8e58-4a34-8d6a-0c8e8a4a1234",
      "eventId": "9f1c2d3e-4a5b-6c7d-8e9f-0a1b2c3d4e5f",
      "tickets": 2,
      "unitPrice": 5000,
      "totalPrice": 10000,
      "bookedAt": "2026-12-12T22:55:00.000Z",
      "status": "CONFIRMED",
      "event": {
        "id": "9f1c2d3e-4a5b-6c7d-8e9f-0a1b2c3d4e5f",
        "eventCode": "TECH-2027",
        "name": "Tech Conference 2027",
        "venue": "Convention Center",
        "category": "Technology",
        "dateTime": "2027-06-15T10:00:00.000Z",
        "ticketPrice": 5000,
        "availableSeats": 118,
        "createdAt": "2026-12-12T20:00:00.000Z",
        "updatedAt": "2026-12-12T22:55:00.000Z"
      }
    }
  ]
}
```
- **Errors:** `401 UNAUTHORIZED`

### `POST /api/bookings/:id/cancel`
Cancels an upcoming `CONFIRMED` booking owned by the authenticated user and atomically restores seats using `Event -> Booking` row locking. No admin override exists for cancelling another user's booking.
- **Authentication:** Required (Booking owner only)
- **Route Parameter:** `id` (UUID)
- **Response (`200 OK`):** `{ "booking": { ... , "status": "CANCELLED" } }`
- **Errors:**
  - `400 VALIDATION_ERROR` (invalid booking UUID)
  - `401 UNAUTHORIZED`
  - `403 FORBIDDEN` (`You can only cancel your own bookings`)
  - `404 NOT_FOUND` (`Booking not found` or `Event not found`)
  - `409 CONFLICT` (`Booking is already cancelled` or `Cannot cancel booking after the event has started`)

---

## 5. Administrative Operations (`ADMIN` Role Only)

All routes below require `Authorization: Bearer <token>` and `role === "ADMIN"` enforced server-side.

### `POST /api/events`
Creates a new upcoming event.
- **Request Body:**
  - `eventCode` (`string`, trimmed, 1–50 chars, unique)
  - `name` (`string`, trimmed, 1–200 chars)
  - `venue` (`string`, trimmed, 1–200 chars)
  - `category` (`string`, trimmed, 1–100 chars)
  - `dateTime` (`string`, ISO-8601 UTC datetime strictly in the future)
  - `ticketPrice` (`integer >= 0`, minor currency units)
  - `availableSeats` (`integer >= 1`)
- **Response (`201 Created`):** `{ "event": { ... } }`
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `409 CONFLICT` (duplicate `eventCode`).

### `PUT /api/events/:id`
Updates one or more fields of an existing event inside a transaction with `SELECT ... FOR UPDATE`.
- **Route Parameter:** `id` (UUID)
- **Request Body:** At least one of `eventCode`, `name`, `venue`, `category`, `dateTime` (future ISO-8601), `ticketPrice` (`>= 0`), `availableSeats` (`>= 1` and `>= confirmedBookedSeats`).
- **Response (`200 OK`):** `{ "event": { ... } }`
- **Errors:** `400 VALIDATION_ERROR` (including empty `{}`), `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND` (`Event not found`), `409 CONFLICT` (`Capacity cannot be reduced below already-booked seats` or duplicate `eventCode`).

### `DELETE /api/events/:id`
Deletes an event inside a transaction with `SELECT ... FOR UPDATE`, only if it has no associated booking history (neither `CONFIRMED` nor `CANCELLED`).
- **Route Parameter:** `id` (UUID)
- **Response (`200 OK`):** `{ "message": "Event deleted successfully" }`
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND` (`Event not found`), `409 CONFLICT` (`Cannot delete an event with existing booking history`).

### `POST /api/events/:id/add-seats`
Atomically increments `availableSeats` on an existing event.
- **Route Parameter:** `id` (UUID)
- **Request Body:** `{ "seats": number }` (`integer >= 1`)
- **Response (`200 OK`):** `{ "event": { ... } }`
- **Errors:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND` (`Event not found`).

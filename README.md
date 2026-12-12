# Event Ticket Booking System

A full-stack Event Ticket Booking System built for the Incubyte Software Craftsperson Apprenticeship assessment using Test-Driven Development (TDD), layered backend architecture, PostgreSQL row-level locking, and a responsive React + Tailwind CSS frontend.

---

## Live Application

The application is deployed and hosted on **Railway** (PostgreSQL database, Node.js/Express/Prisma backend, and React/Vite frontend):

- **Frontend Application:** https://frontend-production-b78aff63.up.railway.app
- **Backend Health Check:** https://backend-production-3b8a6b1c.up.railway.app/api/health
- **Backend API Base URL:** https://backend-production-3b8a6b1c.up.railway.app/api

---

## 1. Problem Statement & Objectives

Event ticketing platforms must handle concurrent reservations without overselling seats, preserve historical booking prices even when ticket prices change later, enforce strict role-based access control for event administration, and maintain an immutable audit trail of bookings and cancellations.

**Key Objectives:**
- Prevent seat overselling and duplicate cancellations under concurrent requests using PostgreSQL transactions and row-level locks (`SELECT ... FOR UPDATE`).
- Preserve historical `unitPrice` and `totalPrice` snapshots in integer minor currency units (`1500` = `$15.00`) to avoid floating-point rounding errors.
- Enforce strict separation of concerns (`routes` → `validators` → `middleware` → `controllers` → `services` → `repositories`).
- Deliver a clean, accessible React UI with role-aware navigation and client/server validation.

---

## 2. Features by Role

### Public Visitors
- Browse upcoming events (`GET /api/events`).
- Search and filter events by name, venue, category, date range, and price range (`GET /api/events/search`).
- Register a new `USER` account (`POST /api/auth/register`) or sign in (`POST /api/auth/login`).

### Authenticated `USER`
- Book one or more tickets for upcoming events with live total calculation and seat availability updates (`POST /api/events/:id/book`).
- View personal booking history (`CONFIRMED` and `CANCELLED`) with preserved historical prices (`GET /api/bookings/me`).
- Cancel eligible upcoming `CONFIRMED` bookings (`POST /api/bookings/:id/cancel`), atomically restoring seats.

### Authenticated `ADMIN`
- Create new events with unique event codes, pricing, dates, and capacities (`POST /api/events`).
- Edit existing event details and capacities (`PUT /api/events/:id`).
- Add seats atomically (`POST /api/events/:id/add-seats`).
- Delete events that have no associated booking history (`DELETE /api/events/:id`).
- Provision initial admin accounts safely via CLI (`npm run seed:admin`).

---

## 3. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Node.js 22, TypeScript, Express 5, Zod, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors` |
| **Database & ORM** | PostgreSQL 16 (Docker Compose), Prisma ORM (`@prisma/client`) |
| **Backend Testing** | Vitest, Supertest |
| **Frontend** | React 19, TypeScript, Vite 6, React Router 7, Tailwind CSS v4 |
| **Frontend Testing** | Vitest, React Testing Library, `@testing-library/user-event`, `jsdom` |

---

## 4. System Architecture

```text
React + Vite Frontend (port 5173)
  │  fetch + Bearer JWT (src/api/client.ts)
  ▼
Express REST API (port 4000)
  ├── Routes (src/routes/)
  ├── Middleware (authenticate, authorize, validateBody/Params/Query, errorHandler)
  ├── Controllers (thin HTTP request/response mapping)
  ├── Services (business rules & prisma.$transaction orchestration)
  └── Repositories (Prisma queries & FOR UPDATE locks)
  │
  ▼
PostgreSQL 16 (port 5432 dev / port 5433 test)
```

---

## 5. Database Design

Defined in [backend/prisma/schema.prisma](backend/prisma/schema.prisma):

- **`User`** (`users`): `id` (UUID), `name`, `email` (unique), `passwordHash`, `role` (`USER | ADMIN`), `createdAt`, `updatedAt`.
- **`Event`** (`events`): `id` (UUID), `eventCode` (unique), `name`, `venue`, `category`, `dateTime`, `ticketPrice` (`Int` minor units), `availableSeats` (`Int`), `createdAt`, `updatedAt`.
- **`Booking`** (`bookings`): `id` (UUID), `userId` (FK → `users.id`), `eventId` (FK → `events.id`, `onDelete: Restrict`), `tickets` (`Int`), `unitPrice` (`Int` snapshot), `totalPrice` (`Int` snapshot), `bookedAt`, `status` (`CONFIRMED | CANCELLED`).

---

## 6. Backend API Documentation

| Method & Path | Auth / Role | Description |
| :--- | :--- | :--- |
| `GET /api/health` | Public | Service health check (`status: "ok"`, ISO-8601 `timestamp`) |
| `POST /api/auth/register` | Public | Register a `USER` account (email trimmed/lowercased; ignores `role` input) |
| `POST /api/auth/login` | Public | Authenticate credentials and return JWT + safe user DTO |
| `GET /api/events` | Public | List upcoming events (`dateTime >= now`) |
| `GET /api/events/search` | Public | Filter by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| `POST /api/events` | `ADMIN` | Create event (`201`; `409` on duplicate `eventCode`) |
| `PUT /api/events/:id` | `ADMIN` | Update event (`409` if `availableSeats < confirmedBookedSeats`) |
| `DELETE /api/events/:id` | `ADMIN` | Delete event (`409` if any booking history exists) |
| `POST /api/events/:id/add-seats` | `ADMIN` | Atomically increment `availableSeats` by positive integer `seats` |
| `POST /api/events/:id/book` | Authenticated | Transactionally reserve tickets (`201`; `409` if insufficient seats or past event) |
| `GET /api/bookings/me` | Authenticated | List authenticated user's bookings (`CONFIRMED` & `CANCELLED`) with event details |
| `POST /api/bookings/:id/cancel` | Owner Only | Transactionally cancel booking and restore seats once (`403` for non-owners, including `ADMIN`) |

All errors return a consistent JSON envelope without exposing stack traces or database internals:
```json
{
  "error": {
    "code": "CONFLICT",
    "message": "Insufficient available seats"
  }
}
```

---

## 7. Authentication, Authorization & Business Rules

- **Password Security**: Hashed with `bcryptjs` (cost factor 10); `password` and `passwordHash` are never returned in responses or logged.
- **Database-Backed JWT Verification**: `authenticate` verifies JWT signature, expiry, non-empty `userId`, and valid `role`, then queries PostgreSQL (`findAuthById`) to ensure the user still exists and uses the database's current `role` (eliminating stale-token privilege escalation).
- **CORS**: Restricted to `CORS_ORIGIN` (defaulting to `http://localhost:5173`).
- **Booking & Cancellation Rules**:
  - `tickets` must be an integer `>= 1`.
  - Past or already-started events cannot be booked or cancelled.
  - Bookings store `unitPrice` and `totalPrice` snapshots at purchase time; later event price updates never alter existing bookings.
  - Cancellation is strictly restricted to the booking owner (no `ADMIN` override), cannot run twice, and preserves the `CANCELLED` record in history.
  - Events with any booking history (`CONFIRMED` or `CANCELLED`) cannot be deleted.

---

## 8. Transactional Seat Management & Concurrency Handling

- **Booking (`BookingService.bookTickets`)**: Inside `prisma.$transaction`, locks the target `events` row with `SELECT ... FOR UPDATE`, re-reads `dateTime`, `ticketPrice`, and `availableSeats`, validates availability, decrements `availableSeats`, and inserts the `CONFIRMED` booking atomically. Concurrent requests for the last seat serialize on the row lock—one succeeds (`201`) and the other receives `409 CONFLICT`.
- **Cancellation (`BookingService.cancelBooking`)**: Inside `prisma.$transaction`, acquires row locks in a consistent **`Event` → `Booking`** order (`FOR UPDATE`) to prevent deadlocks, re-verifies ownership, `CONFIRMED` status, and event start time, increments `availableSeats`, and sets `status = 'CANCELLED'` atomically. Simultaneous cancellations serialize—one succeeds (`200`) and the second receives `409 CONFLICT`.

---

## 9. Project Folder Structure

```text
event-ticket-booking/
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── config/          # env.ts, prisma.ts
│   │   ├── controllers/     # auth, booking, event, health controllers
│   │   ├── middleware/      # auth.middleware, validate.middleware, errorHandler
│   │   ├── repositories/    # user, event, booking repositories
│   │   ├── routes/          # auth, booking, event, health routes
│   │   ├── scripts/         # provisionAdmin.ts (CLI seed:admin)
│   │   ├── services/        # auth, event, booking services
│   │   ├── types/           # errors.ts, express.d.ts
│   │   ├── validators/      # Zod schemas
│   │   ├── app.ts
│   │   └── server.ts
│   └── tests/               # helpers/, unit/, integration/
├── frontend/
│   └── src/
│       ├── api/             # client.ts, auth.api.ts, events.api.ts, bookings.api.ts
│       ├── components/      # Navbar, ProtectedRoute, EventCard, BookingCard, modals
│       ├── context/         # AuthContext.tsx
│       ├── pages/           # EventsPage, LoginPage, RegisterPage, MyBookingsPage, AdminEventsPage
│       ├── test/            # Vitest + RTL tests
│       ├── types/           # index.ts
│       └── utils/           # format.ts
├── prompts/                 # Complete raw AI conversation exports
├── screenshots/             # Application UI screenshots
├── docker-compose.yml
├── AI_USAGE.md
├── TEST_REPORT.md
└── README.md
```

---

## 10. Setup & Running Locally

### Prerequisites
- Node.js `>= 22` and npm
- Docker Desktop (for PostgreSQL)

### 1. Start PostgreSQL
```bash
docker compose up -d
```
Starts `event-ticket-booking-db` on `localhost:5432` and `event-ticket-booking-test-db` on `localhost:5433`.

### 2. Configure Environment Variables
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```
In `backend/.env`, set a strong `JWT_SECRET`, `DATABASE_URL` (`localhost:5432/event_ticket_booking`), `TEST_DATABASE_URL` (`localhost:5433/event_ticket_booking_test`), and `CORS_ORIGIN` (`http://localhost:5173`).

### 3. Install Dependencies & Apply Migrations
```bash
cd backend
npm install
npx prisma generate
npx prisma migrate deploy

cd ../frontend
npm install
```

### 4. Provision an Admin User (Optional)
```bash
cd backend
ADMIN_EMAIL="admin@example.com" ADMIN_PASSWORD="StrongAdminPassword123!" npm run seed:admin
```

### 5. Start Development Servers
```bash
# Terminal 1 — Backend (http://localhost:4000)
cd backend
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd frontend
npm run dev
```

---

## 11. Running Tests & Verification

```bash
# Backend tests (uses TEST_DATABASE_URL on port 5433), typecheck & build
cd backend
npm test
npm run typecheck
npm run build

# Frontend tests (Vitest + React Testing Library), typecheck & build
cd frontend
npm test
npm run typecheck
npm run build
```

### Latest Verified Results (Newly Executed)
- **Backend**: **88 passed / 0 failed** (8 test files), `tsc --noEmit` exit `0`, `tsc` build exit `0`.
- **Frontend**: **45 passed / 0 failed** (8 test files), `tsc --noEmit` exit `0`, `vite build` exit `0`.
- See [TEST_REPORT.md](TEST_REPORT.md) for the full breakdown of automated suites and previously executed live-server QA checks.

---

## Application Screenshots

### Authentication

![Login Page](screenshots/login.png)

![Registration Page](screenshots/register.png)

### Event Discovery

![Events Dashboard (Logged In)](screenshots/events-dashboard-logged-in.png)

### Booking Workflow

![Booking Confirmation](screenshots/booking-confirmation.png)

### Booking History

![My Bookings](screenshots/my-bookings.png)

---

## 13. My AI Usage

AI tools (**Google Antigravity** and **OpenAI ChatGPT**) were used as engineering assistants for project scaffolding, TDD test design, architecture/security review, debugging, and documentation. All code, tests, database migrations, and architectural trade-offs were reviewed and verified by the author.

- Detailed breakdown: [AI_USAGE.md](AI_USAGE.md)
- AI-assisted commits include `Co-authored-by` trailers in Git history.
- Complete, unedited AI conversation exports belong in `prompts/`.

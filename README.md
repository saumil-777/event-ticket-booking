# Event Ticket Booking System

A full-stack Event Ticket Booking System built for the Incubyte Software Craftsperson Apprenticeship assessment using Test-Driven Development (TDD), layered Express/TypeScript architecture, PostgreSQL row-level locking, and a responsive React + Tailwind CSS frontend.

---

## Live Application

The application is deployed and hosted on **Railway** (managed PostgreSQL, Node.js/Express/Prisma backend, and React/Vite frontend):

- **Frontend Application:** https://frontend-production-b78aff63.up.railway.app
- **Backend Health Check:** https://backend-production-3b8a6b1c.up.railway.app/api/health
- **Backend API Base URL:** https://backend-production-3b8a6b1c.up.railway.app/api

---

## 1. Key Features

### Public Visitors
- Browse upcoming events (`GET /api/events`).
- Search and filter events by name, venue, category, date range, and price range (`GET /api/events/search`).
- Register a `USER` account (`POST /api/auth/register`) or sign in (`POST /api/auth/login`).

### Authenticated `USER`
- Book one or more tickets for upcoming events with live total calculation (`POST /api/events/:id/book`).
- View personal booking history (`CONFIRMED` and `CANCELLED`) with preserved historical prices (`GET /api/bookings/me`).
- Cancel eligible upcoming `CONFIRMED` bookings (`POST /api/bookings/:id/cancel`), atomically restoring seats.

### Authenticated `ADMIN`
- Create events with unique event codes, pricing, dates, and capacities (`POST /api/events`).
- Edit existing event details and capacities (`PUT /api/events/:id`).
- Add seats atomically (`POST /api/events/:id/add-seats`).
- Delete events that have no associated booking history (`DELETE /api/events/:id`).
- Provision admin accounts securely via CLI (`npm run seed:admin`).

---

## 2. Application Screenshots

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

## 3. System Architecture

![System Architecture Diagram](docs/architecture.svg)

The backend follows a strict layered separation:
`routes` → `validators` (Zod) → `middleware` (`authenticate`, `authorize`, `errorHandler`) → `controllers` (thin HTTP mapping) → `services` (business rules & `prisma.$transaction`) → `repositories` (Prisma ORM + raw `FOR UPDATE` locking) → PostgreSQL.

---

## 4. Engineering Highlights

1. **Transaction-Safe Ticket Booking:**
   - *Problem:* Checking seat availability and creating a booking in separate queries risks partial writes or overselling.
   - *Approach:* `BookingService.bookTickets` wraps row locking, validation, seat decrement, and booking creation in `prisma.$transaction`.
   - *Why:* Ensures either both the seat decrement and booking insert commit together, or both roll back.
   - *Modules:* [booking.service.ts](backend/src/services/booking.service.ts), [booking.repository.ts](backend/src/repositories/booking.repository.ts).

2. **Database Row Locking & Last-Seat Concurrency Protection:**
   - *Problem:* If two users simultaneously request the final remaining seat, standard read-then-write checks both read `availableSeats = 1` and oversell to `-1`.
   - *Approach:* Inside `prisma.$transaction`, `BookingRepository.lockEventForBooking` executes `SELECT ... FROM events WHERE id = $1 FOR UPDATE` before checking `dateTime` and `availableSeats < tickets`.
   - *Why:* PostgreSQL serializes concurrent transactions on the same event row without requiring application-level distributed locks or `SERIALIZABLE` retry loops across unrelated rows. The first transaction commits and decrements `availableSeats` to `0`; the waiting transaction then reads `0` and fails cleanly with `409 CONFLICT` (`Insufficient available seats`).
   - *Modules:* [booking.repository.ts](backend/src/repositories/booking.repository.ts), [bookings.test.ts](backend/tests/integration/bookings.test.ts).

3. **Atomic Cancellation & Consistent Lock Ordering:**
   - *Problem:* Simultaneous cancellation requests for one booking could restore seats twice, or reverse lock orders (`Booking` → `Event` vs `Event` → `Booking`) could deadlock with concurrent bookings/updates.
   - *Approach:* `BookingService.cancelBooking` resolves `eventId` and acquires locks in consistent **`Event` → `Booking`** order (`lockEventForCancellation`, then `lockBookingById` with `FOR UPDATE`). It verifies ownership, `status !== 'CANCELLED'`, and `dateTime > now` on the freshly locked rows, then increments `availableSeats` and marks `status = 'CANCELLED'` in the same transaction.
   - *Why:* Prevents double seat restoration and eliminates lock-order deadlocks with `bookTickets`, `updateEvent`, and `deleteEvent` (which also lock `events` first).
   - *Modules:* [booking.service.ts](backend/src/services/booking.service.ts), [event.service.ts](backend/src/services/event.service.ts).

4. **Server-Side JWT Authentication (Database-Backed):**
   - *Problem:* Stateless JWTs alone can remain valid after a user is deleted or downgraded from `ADMIN` to `USER`.
   - *Approach:* `authenticate` verifies JWT signature, expiry, non-empty `userId`, and valid `role`, then queries PostgreSQL via `userRepository.findAuthById` to confirm the user still exists and reads `user.role` from the database.
   - *Why:* Prevents deleted accounts and stale admin tokens from retaining access.
   - *Modules:* [auth.middleware.ts](backend/src/middleware/auth.middleware.ts), [user.repository.ts](backend/src/repositories/user.repository.ts).

5. **Server-Side Role-Based Authorization:**
   - *Problem:* Client-side route guards only control UI visibility and can be bypassed.
   - *Approach:* Admin routes attach `authorize('ADMIN')` after `authenticate`; `register` always assigns `role: 'USER'` and ignores any client-supplied role; cancellation checks `booking.userId === userId` with no admin override.
   - *Modules:* [event.routes.ts](backend/src/routes/event.routes.ts), [auth.service.ts](backend/src/services/auth.service.ts), [booking.service.ts](backend/src/services/booking.service.ts).

6. **Password Hashing:**
   - *Problem:* Plaintext or weakly hashed passwords expose user credentials on breach.
   - *Approach:* `AuthService` and `provisionAdmin` hash passwords with `bcryptjs` (`BCRYPT_SALT_ROUNDS = 10`) and map users through `toSafeUser` so `passwordHash` is never returned.
   - *Modules:* [auth.service.ts](backend/src/services/auth.service.ts), [provisionAdmin.ts](backend/src/scripts/provisionAdmin.ts).

7. **Historical Booking Price Snapshots:**
   - *Problem:* Updating an event's `ticketPrice` later would retroactively alter historical receipts if bookings referenced live event pricing.
   - *Approach:* `bookings` stores integer `unitPrice` and `totalPrice` (`unitPrice * tickets`) in minor currency units (e.g., `1500` = `$15.00`) at booking time, avoiding floating-point precision errors.
   - *Modules:* [schema.prisma](backend/prisma/schema.prisma), [booking.service.ts](backend/src/services/booking.service.ts).

8. **Input Validation & Centralized Error Handling:**
   - *Problem:* Malformed inputs and raw Prisma errors (`P2002`) can leak stack traces or cause `500` responses.
   - *Approach:* Zod middleware (`validateBody`, `validateParams`, `validateQuery`) validates all requests; `errorHandler` maps `AppError` subclasses and Prisma `P2002` unique violations to consistent `{ error: { code, message, details? } }` responses.
   - *Modules:* [validate.middleware.ts](backend/src/middleware/validate.middleware.ts), [errorHandler.ts](backend/src/middleware/errorHandler.ts), [errors.ts](backend/src/types/errors.ts).

9. **Database Migration Strategy:**
   - *Problem:* Unversioned schema changes break environment parity between local dev, test DB, and Railway production.
   - *Approach:* Prisma Migrate tracks SQL migrations in `backend/prisma/migrations/` and applies them non-destructively via `npx prisma migrate deploy`.
   - *Modules:* [schema.prisma](backend/prisma/schema.prisma), [migration.sql](backend/prisma/migrations/20261212192839_init/migration.sql).

10. **Admin Provisioning Security:**
    - *Problem:* Hardcoded admin seeds or auto-seeding on server startup create credential exposure risks.
    - *Approach:* Explicit CLI script `npm run seed:admin` reads `ADMIN_EMAIL` and `ADMIN_PASSWORD` from environment variables, refuses to promote existing `USER` accounts, leaves existing `ADMIN` accounts untouched, and never logs passwords.
    - *Modules:* [provisionAdmin.ts](backend/src/scripts/provisionAdmin.ts).

---

## 5. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Node.js 22, TypeScript, Express 5, Zod, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors` |
| **Database & ORM** | PostgreSQL 16 (Docker Compose locally, managed Postgres on Railway), Prisma ORM (`@prisma/client`) |
| **Backend Testing** | Vitest, Supertest |
| **Frontend** | React 19, TypeScript, Vite 6, React Router 7, Tailwind CSS v4 |
| **Frontend Testing** | Vitest, React Testing Library, `@testing-library/user-event`, `jsdom` |
| **Hosting** | Railway (Frontend, Backend, PostgreSQL) |

---

## 6. Project Structure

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
├── docs/
│   ├── API.md               # Complete REST API reference
│   ├── DEMO.md              # 60–90 second product demonstration walkthrough
│   └── architecture.svg     # System architecture diagram
├── prompts/                 # AI conversation history and prompt notes
├── screenshots/             # Application UI screenshots
├── docker-compose.yml
├── AI_USAGE.md
├── TEST_REPORT.md
└── README.md
```

---

## 7. API Documentation

Full endpoint documentation—including request schemas, query parameters, response payloads, and error codes—is available in **[docs/API.md](docs/API.md)**.

| Domain | Endpoints |
| :--- | :--- |
| **Health** | `GET /api/health` |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login` |
| **Events (Public)** | `GET /api/events`, `GET /api/events/search` |
| **Bookings (Auth)** | `POST /api/events/:id/book`, `GET /api/bookings/me`, `POST /api/bookings/:id/cancel` |
| **Admin (`ADMIN`)** | `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`, `POST /api/events/:id/add-seats` |

---

## 8. Setup & Running Locally

### Prerequisites
- Node.js `>= 22` and npm
- Docker Desktop (for local PostgreSQL)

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
In `backend/.env`, set a strong `JWT_SECRET`, `DATABASE_URL` (`localhost:5432/event_ticket_booking`), `TEST_DATABASE_URL` (`localhost:5433/event_ticket_booking_test`), and `CORS_ORIGIN` (`http://localhost:5173`). In `frontend/.env`, set `VITE_API_BASE_URL=http://localhost:4000/api`.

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

## 9. Running Tests & Verification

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

### Latest Verified Results
- **Backend:** **88 passed / 0 failed** (8 test files), `npm run typecheck` (`tsc --noEmit`) passed, `npx tsc` passed. *(Note: `npm run build` runs `prisma generate && tsc`; on Windows, `prisma generate` can hit an `EPERM` rename lock on `query_engine-windows.dll.node` if a local Node process holds the DLL open, while `npx tsc` and Linux/Railway builds succeed cleanly.)*
- **Frontend:** **45 passed / 0 failed** (8 test files), `npm run typecheck` (`tsc --noEmit`) passed, `npm run build` (`vite build`) passed.
- See [TEST_REPORT.md](TEST_REPORT.md) for the full breakdown of automated suites, mobile responsiveness audits, and live-server QA checks.

---

## 10. Product Demonstration

See **[docs/DEMO.md](docs/DEMO.md)** for a structured 60–90 second walkthrough covering registration/login, event discovery, transactional booking, booking history, cancellation, and admin event management.

---

## 11. Known Limitations

- **Production Admin Provisioning:** An admin account must be explicitly provisioned via `npm run seed:admin` with `ADMIN_EMAIL` and `ADMIN_PASSWORD`; public registration never grants `ADMIN` privileges.
- **No Automated Browser E2E Suite in Repo:** All 133 automated tests run via Vitest/Supertest/React Testing Library; real-browser verification was performed manually/via temporary Playwright audits as documented in [TEST_REPORT.md](TEST_REPORT.md).
- **Single-Origin CORS Setting:** `CORS_ORIGIN` accepts a single configured origin string (defaulting to `http://localhost:5173`).

---

## My AI Usage

AI tools (**Google Antigravity** and **OpenAI ChatGPT**) were used as engineering assistants for project scaffolding, TDD test design, architecture/security review, debugging, and documentation. All code, tests, database migrations, and architectural trade-offs were reviewed and verified by the author.

- Detailed breakdown: [AI_USAGE.md](AI_USAGE.md)
- AI-assisted commits include `Co-authored-by` trailers in Git history.
- Complete Antigravity conversation history and curated prompt notes are stored in [prompts/](prompts/).

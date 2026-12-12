# Product Demonstration Walkthrough (60–90 Seconds)

This walkthrough guides a reviewer through the complete user and admin lifecycle on the live application (`https://frontend-production-b78aff63.up.railway.app`) or a local development instance (`http://localhost:5173`).

---

## Prerequisites

- Backend and PostgreSQL running (live on Railway or locally via Docker Compose + Prisma migrations).
- At least one upcoming event created by an `ADMIN` account (for example via `/admin/events`).

---

## 1. Registration or Sign In (0:00 – 0:15)

1. Open `/register` (or click **Register** in the top navigation bar).
2. Enter a name, email address, and password (minimum 8 characters), then click **Create account**.
   - **What you should see:** Client-side validation for invalid input; on success, automatic redirect to `/login` (or sign in directly at `/login`), followed by the authenticated navbar showing **Events**, **My Bookings**, your display name, and **Logout**.
   - **Security note:** Public registration always creates a `USER` account; `ADMIN` accounts are provisioned exclusively via `npm run seed:admin`.

## 2. Event Discovery & Filtering (0:15 – 0:30)

1. On `/events`, browse the grid of upcoming events.
2. Test the search bar and filters (event name, venue, category, date range, min/max price in `$`), then click **Search** and **Clear Filters**.
   - **What you should see:** Event cards displaying category badge, unique event code, name, venue, formatted date/time, ticket price (`$XX.XX`), and remaining `availableSeats`. Past events are excluded automatically.

## 3. Ticket Booking & Confirmation (0:30 – 0:45)

1. Click **Book Tickets** on an available event card.
2. In the booking modal, enter a positive integer quantity (e.g., `2`) and verify the live total calculation.
3. Click **Confirm Booking**.
   - **What you should see:** A confirmation banner showing the reserved ticket count and total paid, and an immediate decrement in the event card's `availableSeats`.
   - **Behind the scenes:** `POST /api/events/:id/book` locks the event row (`SELECT ... FOR UPDATE`), verifies availability, decrements seats, and snapshots `unitPrice` and `totalPrice` inside one PostgreSQL transaction.

## 4. Booking History (0:45 – 0:55)

1. Click **My Bookings** (`/bookings`) in the navbar.
   - **What you should see:** Your reservations ordered newest-first, displaying event details, ticket count, preserved `unitPrice`, `totalPrice`, booking reference UUID, timestamp, and `CONFIRMED` status badge.

## 5. Booking Cancellation & Seat Restoration (0:55 – 1:10)

1. On a `CONFIRMED` upcoming booking card, click **Cancel Booking**.
2. In the confirmation dialog, click **Confirm Cancellation**.
   - **What you should see:** Status changes from `CONFIRMED` to `CANCELLED`, the **Cancel Booking** button is removed (preventing double cancellation), and navigating back to **Events** shows the seats restored.

## 6. Admin Event Management (1:10 – 1:30)

1. Sign in with an `ADMIN` account (provisioned via `npm run seed:admin`).
2. Click **Admin Events** (`/admin/events`) in the navbar (hidden from `USER` accounts and enforced server-side via `authorize('ADMIN')`).
3. Demonstrate:
   - **Create Event:** Add an upcoming event with a unique `eventCode`, price, date, and initial capacity.
   - **Add Seats:** Atomically increment `availableSeats` on an existing event.
   - **Edit Event:** Update event details or capacity (protected against reducing seats below confirmed bookings).
   - **Delete Event:** Events with no booking history delete cleanly; events with `CONFIRMED` or `CANCELLED` bookings are protected with HTTP `409 Conflict`.

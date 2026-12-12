# Test Report

This report records verified test, typecheck, build, and QA results for the Event Ticket Booking System.

---

## 1. Freshly Executed Automated Verification

### Backend (`cd backend`)
- **`npm test` (`vitest run`)**: **88 passed / 0 failed** (8 test files) against `TEST_DATABASE_URL` (`localhost:5433/event_ticket_booking_test`):
  - `tests/integration/events.test.ts` — **34 passed**
  - `tests/integration/bookings.test.ts` — **22 passed** (includes concurrent booking & concurrent cancellation tests)
  - `tests/integration/auth.middleware.test.ts` — **14 passed**
  - `tests/integration/auth.test.ts` — **8 passed** (includes concurrent duplicate registration test)
  - `tests/unit/provisionAdmin.test.ts` — **4 passed**
  - `tests/integration/cors.test.ts` — **3 passed**
  - `tests/integration/health.test.ts` — **2 passed**
  - `tests/unit/errorHandler.test.ts` — **1 passed** (`Prisma P2002` → `409 CONFLICT`)
- **`npm run typecheck` (`tsc --noEmit`)**: **Passed** (exit code `0`)
- **`npm run build` (`tsc`)**: **Passed** (exit code `0`)

### Frontend (`cd frontend`)
- **`npm test` (`vitest run`)**: **45 passed / 0 failed** (8 test files) in `jsdom` with mocked `fetch` responses:
  - `src/test/AdminEvents.test.tsx` — **10 passed**
  - `src/test/Events.test.tsx` — **9 passed**
  - `src/test/MyBookings.test.tsx` — **7 passed**
  - `src/test/Auth.test.tsx` — **6 passed**
  - `src/test/apiClient.test.ts` — **4 passed**
  - `src/test/ProtectedRoute.test.tsx` — **4 passed**
  - `src/test/Navbar.test.tsx` — **4 passed**
  - `src/test/App.test.tsx` — **1 passed**
- **`npm run typecheck` (`tsc --noEmit`)**: **Passed** (exit code `0`)
- **`npm run build` (`tsc -b && vite build`)**: **Passed** (`61 modules transformed`, exit code `0`)

---

## 2. Business Rules, Concurrency & Security Coverage

- **Authentication & RBAC**: Email normalization, bcrypt password hashing, `ADMIN` privilege escalation prevention on `/api/auth/register`, generic `401` on invalid login, DB-backed user existence & current-role lookup on JWT verification, `403` for `USER` on admin routes.
- **Event Management**: Unique `eventCode` (`P2002` → `409`), future-date validation, integer minor-unit pricing, multi-filter search, capacity reduction below confirmed bookings rejected (`409`), deletion blocked when any booking history (`CONFIRMED` or `CANCELLED`) exists (`409`), atomic seat additions.
- **Booking & Cancellation**: PostgreSQL `SELECT ... FOR UPDATE` row locking prevents overselling under simultaneous `Promise.all` requests for the last seat; consistent `Event` → `Booking` lock ordering prevents duplicate cancellation and double seat restoration; historical `unitPrice`/`totalPrice` snapshots remain unchanged after event price updates; owner-only cancellation (`403` for other users including `ADMIN`); cancellation blocked after event start (`409`).
- **Admin Provisioning & CORS**: Explicit CLI-only `provisionAdmin` rejects missing credentials, refuses to promote `USER`s, and is idempotent; CORS restricts `Access-Control-Allow-Origin` to `CORS_ORIGIN`.

---

## 3. Previously Executed Live-Server E2E QA (Phase 6A)

During Phase 6A, a live integration script ran against the running Vite dev server (`http://localhost:5173`), Express API (`http://localhost:4000`), and development PostgreSQL (`localhost:5432`), verifying admin CRUD, seat additions, user registration/login, search, booking, price snapshot preservation, owner-only cancellation, and seat restoration.

---

## Real Browser Mobile Responsiveness Audit

Executed against the live running application using a temporary Playwright installation outside the repository:

- **Browser**: Playwright Chromium (`chromium v1259`)
- **Mode**: Headless
- **Viewport**: `390 × 844`
- **Backend**: `http://localhost:4000`
- **Frontend**: `http://localhost:5173`

### Tested Views (9 Views)
1. Login (`/login`)
2. Registration (`/register`)
3. Events dashboard (`/events`)
4. Mobile navigation open (`#mobile-nav`)
5. Booking modal (`BookingModal`)
6. My Bookings empty state (`/bookings`)
7. Admin dashboard (`/admin/events`)
8. Create Event modal (`EventFormModal`)
9. Add Seats modal (`AddSeatsModal`)

### Measured Results
- **Horizontal overflow**: None (`scrollWidth === 390 === innerWidth` across all 9 views)
- **Clipped text blocks**: Zero
- **Overflowing elements**: Zero
- **Booking modal**: `358 × 336` (fits within `390 × 844`)
- **Event form modal**: `358 × 690` (fits within `390 × 844`)
- **Add Seats modal**: `358 × 274` (fits within `390 × 844`)

### Limitations & Touch-Target Observations
- **Not tested in this first mobile pass**: Populated `BookingCard` and `CancelBookingModal` were not tested in this run because the QA admin account had no bookings on `/bookings`.
- **Touch-target observations**: Secondary buttons (`Menu`/`Close`, `Logout`, `Add Seats`, `Edit`, `Delete`) measured `34px` height and mobile navigation links measured `32px` height. These are non-blocking improvement opportunities rather than functional failures.

### Additional Audit: Populated Booking and Cancellation Workflow

Executed in a follow-up mobile browser pass against the live application:
- **Browser**: Playwright Chromium (`chromium v1259`), headless
- **Viewport**: `390 × 844`
- **Test account**: Disposable QA user (no real user bookings modified)

**Tested views:**
1. Populated My Bookings page with `CONFIRMED` booking
2. `BookingCard` component (`CONFIRMED` and `CANCELLED`)
3. `CancelBookingModal`
4. My Bookings page after successful cancellation

| Component | Dimensions |
| :--- | :--- |
| `BookingCard` (`CONFIRMED`) | `358 × 384` |
| `CancelBookingModal` | `358 × 188` |
| `BookingCard` (`CANCELLED`) | `358 × 338` |

**Findings:**
- Zero horizontal overflow (`scrollWidth === 390 === innerWidth`)
- Zero clipped text and zero overlapping elements
- Cancellation confirmation buttons fit inside the viewport
- Successful cancellation message (`"Booking cancelled successfully."`) appeared
- Booking status changed from `CONFIRMED` to `CANCELLED` and the `Cancel Booking` button disappeared after cancellation

**Touch-target observations (non-blocking usability improvement opportunities):**
- `Cancel Booking`: `34px` high
- `Keep Booking`: `38px` high
- `Confirm Cancellation`: `36px` high

---

## 4. Known Unverified Areas

- **Automated Browser E2E Suite**: No permanent Playwright or Cypress suite is installed in the repository; frontend automated tests use `jsdom` with mocked `fetch`.

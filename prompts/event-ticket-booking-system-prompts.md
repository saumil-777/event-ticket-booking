# Event Ticket Booking System — Prompt Notes

**Transparency note:** These are retrospective, curated notes showing the kinds of prompts I used while building the Event Ticket Booking System. I wrote them in a natural first-person voice to walk through how I collaborated with AI tools across the project. They aren't an exact export of the original chats, so they shouldn't be treated as a complete or unedited history. Any full conversation exports or public share links are stored separately where available.

### 1. Understanding the assignment and planning the project

I've got an assessment to build a full-stack Event Ticket Booking System using Node.js, TypeScript, and Express on the backend, React on the frontend, and PostgreSQL for the database. Can you help me break these requirements down into manageable phases and suggest a practical architecture? I want to keep the codebase straightforward, without missing critical pieces like auth, admin permissions, booking rules, or concurrency.

Walk through the requirements carefully and turn them into an implementation plan. Also, flag anything that could bite me later—especially around seat availability, cancellations, duplicate bookings, and regular users trying to hit admin endpoints.

### 2. Project setup and backend foundation

Let's get the project structure set up for both the backend and frontend. I want TypeScript across the stack, Express for the API, Prisma for database access, PostgreSQL running via Docker Compose, and a clean separation between routes, controllers, services, and validation.

Keep the local dev setup practical for Windows. Explain which environment variables I need, what belongs in `.env.example`, and what needs to stay out of Git.

Also, help me add a basic health check endpoint and centralized error handling. Let's write tests for the expected behavior before moving on to the next feature.

### 3. Authentication and authorization

Let's build registration and login. Passwords need to be hashed, auth should use JWTs, and registration should never let someone pick their own role—every new account has to start as a regular user.

I also want protected routes to verify the user's current role straight from the database instead of blindly trusting an old role claim in a token. Let's make sure we have tests covering invalid credentials, duplicate emails, missing tokens, and unauthorized access.

Before we call this done, do a quick security review of the whole auth flow.

### 4. Event management

Help me build the event APIs for creating, listing, searching, updating, and deleting events. Only admins should be allowed to create, update, delete, or add seats.

Each event needs a unique code, name, venue, category, date and time, ticket price, and available seat count. For search, let's support filters for name, venue, category, date range, and price range.

Pay close attention to validation and edge cases. For instance, an admin shouldn't be able to update an event's available seats to a number lower than the tickets already booked. Add tests for all of these rules.

### 5. Booking and cancellation logic

Now let's tackle the booking and cancellation workflow. A user should be able to book a whole number of tickets as long as the event hasn't started yet and has enough seats left.

Each booking needs to store the user, event, ticket quantity, booking timestamp, status, and a snapshot of the ticket price and total amount—so if an event's price changes later, existing bookings still show what the user actually paid.

Make sure seat deduction and booking creation are atomic. Think through race conditions so two people buying at the exact same time can't book the same last seats. For cancellations, only the booking owner should be able to cancel, only before the event starts, and only once. Restoring the seats and marking the booking as cancelled need to happen in the same database transaction.

Write solid tests for overbooking, cancellations, ownership checks, double-cancellations, and concurrent booking requests.

### 6. Frontend authentication and navigation

Let's hook up the React frontend to the backend auth APIs. I need registration, login, logout, protected routes, and an admin-only route.

Make sure auth state survives a page refresh cleanly, and handle missing, malformed, or expired tokens gracefully without leaving the user stuck on a broken screen. Keep the UI clean and intuitive.

Add frontend tests covering the core auth flows and route protection.

### 7. Event discovery and booking UI

Let's build the events dashboard so users can browse events, search and filter them, pick a ticket quantity, and book.

Make sure you match the exact API response shapes and query parameter names the backend uses. The available seat count should update right after a successful booking, and errors like sold-out events or invalid quantities should show clear messages.

Also, prevent the booking form from letting users pick zero or negative tickets.

### 8. Booking history and cancellation UI

Build the "My Bookings" page using our existing bookings API. Display the event details, ticket quantity, pricing breakdown, booking date, and current status.

Add a confirmation step before cancelling a booking. Users shouldn't be able to cancel someone else's booking or cancel something that's already cancelled. Handle API errors clearly and refresh the UI state after a successful cancellation.

### 9. Admin event management UI

Now let's build the admin event management dashboard. Admins should be able to create new events, edit details, add seats, and delete eligible events.

Keep the admin interface separate from the regular user experience, and make sure standard users can't see or reach admin controls. Include sensible form validation for dates, prices, and seat counts.

Write tests for the admin forms and role-based UI visibility—and remember, hiding buttons on the frontend isn't enough; the backend still needs to enforce every permission check.

### 10. Final QA and security review

All the main features are built. Help me review the project end-to-end without making unnecessary changes.

Check the setup instructions, environment variables, database migrations, backend and frontend test suites, typechecks, and production builds. Walk through the key user and admin flows—booking, cancellation, seat restoration, and access control.

Be clear about what's covered by API-level tests versus actual browser-based testing, and don't claim a browser workflow was tested if it wasn't.

### 11. Admin provisioning and CORS hardening

I caught two setup and security gaps: there's no clean way to provision the first admin account, and our CORS setup is currently way too permissive.

Help me write a CLI-only admin provisioning script that pulls credentials from environment variables, hashes the password, never logs secrets, is safe to run multiple times for an existing admin, and refuses to silently promote an existing regular user.

Also, tighten up CORS using an environment variable with a localhost default for development. Requests from unapproved browser origins shouldn't get CORS headers, while standard non-browser API clients can still reach the API. Keep auth and role checks completely independent of CORS.

Write the tests first, show me them failing, and wait for my go-ahead before implementing the fixes.

### 12. Responsive navigation

The navbar feels cramped on smaller screens. Help me add an accessible mobile menu while keeping desktop navigation intact.

The menu should expose its expanded/collapsed state to assistive technology, keep the distinct links for regular users versus admins, and automatically close after navigating or logging out. Add tests for the accessible toggle and role-based links, and be upfront about the fact that DOM tests alone don't prove how the layout actually looks on a real mobile viewport.

### 13. Documentation and submission preparation

I'm getting the project ready to submit. Inspect the actual repository before writing any documentation so everything matches the real code.

I need a clean, professional README covering the project overview, features, architecture, database design, API endpoints, setup steps, environment variables, migrations, run commands, and test instructions. Verify every detail against the source code instead of guessing.

Also put together a separate test report and an AI usage disclosure. Be completely transparent about what was tested and what wasn't, and don't claim these docs replace the full AI chat histories required for the assessment.

Before committing anything, show me the modified files, run `git diff --check`, and wait for me to review.

### 14. Reviewing and improving the final submission

Do a final submission audit. Verify that the README matches our actual routes and setup commands, all screenshot links point to real files, test counts match the latest test run, and the AI usage disclosure is accurate.

Flag any missing assets or potential blockers for submission. Don't invent screenshots, test results, deployment details, or chat exports, and hold off on committing until I sign off on the final changes.

# AI Usage Documentation

This document describes how AI tools assisted during the development of the Event Ticket Booking System, in accordance with the assessment's AI transparency requirements.

> **Note:** This summary does **not** replace the complete, unedited AI conversation histories required in the `prompts/` directory.

---

## 1. AI Tools Used

- **Google Antigravity**: Used inside the IDE workspace for environment inspection, TDD test authoring, layered backend and frontend implementation, PostgreSQL concurrency verification, code audits, and documentation.
- **OpenAI ChatGPT**: Used for planning, requirements breakdown, and phase-by-phase review guidance.

---

## 2. How AI Assisted

- **Scaffolding & Configuration**: Generated Docker Compose PostgreSQL setup, TypeScript/Vitest/Vite/Tailwind configurations, and Prisma schema/migrations.
- **TDD & Implementation**: Wrote failing RED tests before production implementation across authentication, event management, transactional booking/cancellation, and React UI modules.
- **Security & Concurrency Audits**: Identified and fixed Prisma `P2002` race-condition handling, DB-backed JWT role verification, `Event` → `Booking` `FOR UPDATE` lock ordering, and `CORS_ORIGIN` enforcement.
- **Documentation**: Drafted `README.md`, `TEST_REPORT.md`, and `AI_USAGE.md`.

---

## 3. Human Review & Verification

- Every phase followed a staged **RED → GREEN → REFACTOR/AUDIT → COMMIT** review gate approved by the author.
- All automated tests (`88` backend, `45` frontend), TypeScript typechecks, and production builds were executed and verified locally before committing.
- Manual UI verification was performed by the author in a local browser session.

---

## 4. Git Commit Attribution

All AI-assisted commits in the repository include explicit co-author trailers:

```text
Co-authored-by: Google Antigravity <AI@users.noreply.github.com>

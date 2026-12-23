# CreditTrail Testing Report

Executed on Windows (`Node.js v24.11.0`, `npm 11.6.1`) on **December 23, 2026**.

## Summary

| Suite | Runner | Test Files | Tests | Result |
| --- | --- | --- | --- | --- |
| Backend unit & API integration | Vitest 4.1.12 + Supertest | 5 | 25 | **25 passed, 0 failed** |
| Frontend component & routing | Vitest 4.1.12 + React Testing Library | 1 | 3 | **3 passed, 0 failed** |
| Production frontend build | Vite 7.3.8 | — | — | **Succeeded in 4.10s** (`dist/assets/index-*.js` 356.66 kB, gzip 105.89 kB) |

## Backend Tests Executed (`npm run test:server`)

1. **`tests/utilization.test.js` (8 tests — passed)**
   - Integer paise conversion without IEEE-754 drift (`0.1 + 0.2 === 30` paise).
   - BigInt basis-point half-up rounding (`33.33%`, `66.67%`, `0%`, `70%`).
   - Zero/missing/negative credit limit exclusion (never divides by zero).
   - Exact reduction calculation to reach educational threshold.
   - Zero balance card handling.
   - Partial aggregate utilization flagging when cards lack valid limits.
   - Over-limit detection (> 100%).
   - Multi-card what-if paydown simulation with non-prediction disclaimer.

2. **`tests/recommendations.test.js` (4 tests — passed)**
   - Rule 7 (`R7_NO_HISTORY`) NA/NH guidance when no accounts exist.
   - Clean low-utilization profile yields zero warning cases.
   - Deterministic priority ordering across competing rules (`R1_OVERDUE` < `R4_NOT_MINE` < `R6_CLOSED_STILL_ACTIVE` < `R2_HIGH_UTILIZATION` < `R8_MULTIPLE_ENQUIRIES`).
   - Rule 5 (`R5_DUPLICATE_ACCOUNT`) and Rule 9 (`R9_MISSING_DATA`).

3. **`tests/verification.test.js` (3 tests — passed)**
   - Balance reduction confirms utilization case, status change confirms closed-account case, persistent overdue remains `unresolved`.
   - Cross-bureau comparison surfaces explicit `bureauWarning`.
   - Ambiguous heuristic match & missing limits route to `needs_manual_review`.

4. **`tests/disputes.test.js` (4 tests — passed)**
   - RBI reference-date estimator (`9th`, `16th`, `23rd`, month-end, year rollover to Jan 9).
   - 30-calendar-day dispute window tracking (`within` and `past 30 days`).
   - Missing filing date handled safely.
   - Structured dispute letter generation with `RBI/2023-24/72` reference and non-legal disclaimer.

5. **`tests/api.test.js` (6 tests — passed)**
   - Blocks unauthenticated access (`401`).
   - Registers user (hashing password, stripping `password_hash`), rejects wrong password (`401`), accepts valid login (`200`).
   - Validates invalid snapshot payloads (`400 VALIDATION_ERROR`).
   - Enforces user data isolation: User B receives `404` when reading/deleting User A's snapshots or cases.
   - Enforces **Proof, not checkboxes**: `PATCH /api/cases/:id` with `{ status: "confirmed" }` returns `400 PROOF_REQUIRED`; recording a payment leaves case `awaiting_report`.
   - End-to-end Priya demo load, status check (`confirmed`, `unresolved`, `awaiting_report`), dispute status validation, dispute letter endpoint, JSON export (`GET /api/export`), and account deletion (`DELETE /api/account` invalidating session).

## Frontend Tests Executed (`npm run test:client`)

1. **`src/tests/app.test.jsx` (3 tests — passed)**
   - Landing page renders tagline, *Proof, not checkboxes* section, and Priya demo CTA.
   - Unauthenticated `/dashboard` redirects cleanly to `/login`.
   - Authenticated Dashboard renders Fictional Demo banner, score (`708`), utilization (`22.4%`), and card breakdown.

## Issues Caught & Fixed During Testing

1. Missing relative import path in `server/src/services/disputes/disputeService.js` (`../verification/reportingCycleService.js`).
2. `express-rate-limit` default-export deprecation warning switched to named export `{ rateLimit }`.
3. Zod 4 optional union fields in `snapshotValidators.js` and `disputeValidators.js` updated with explicit `.optional()` so omitted numeric/date fields parse as `null`.
4. Async assertion timing and duplicate-match selector updated in `client/src/tests/app.test.jsx`.

## Manual Verification Pending / Notes

- Playwright/Cypress headless E2E automation was not added in this MVP timebox; live browser walkthrough verification is documented separately after final server verification.

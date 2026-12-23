# CreditTrail REST API Reference

Base URL: `/api` (development proxy via `http://localhost:5173/api` -> `http://localhost:4000/api`).

All responses follow a consistent envelope:
- Success: `{ "success": true, "data": { ... } }`
- Error: `{ "success": false, "error": { "code": "...", "message": "...", "details": [...] } }`

Authentication uses an `httpOnly` cookie (`credittrail_session`) or optional `Authorization: Bearer <token>` header.

## Endpoints

### Health
- `GET /api/health` — Public health check.

### Authentication
- `POST /api/auth/register` — Create user + consent record, sets session cookie.
- `POST /api/auth/login` — Verify bcrypt hash, sets session cookie.
- `POST /api/auth/logout` — Clears session cookie.
- `GET /api/auth/me` — Returns current authenticated user & consent records.

### Profile
- `GET /api/profile` — Fetch authenticated profile & consents.
- `PUT /api/profile` — Update `name`, `goal`, `cityRegion`, or `utilizationThreshold` (5–90).

### Report Snapshots
- `GET /api/snapshots` — List user's snapshots with account & enquiry counts.
- `POST /api/snapshots` — Create snapshot with nested accounts & enquiries; runs rule-based diagnosis engine and upserts cases.
- `GET /api/snapshots/:id` — Fetch single snapshot + analysis (404 if not owned by user).
- `DELETE /api/snapshots/:id` — Delete snapshot (cascades accounts & enquiries).

### Analysis
- `GET /api/analysis/overview?snapshotId=` — Dashboard overview, totals, utilization, completeness, case summary, latest verification.
- `GET /api/analysis/utilization?snapshotId=` — Detailed card & aggregate utilization breakdown.
- `GET /api/analysis/factors?snapshotId=` — All 8 credit profile factors (`established`, `inferred`, `unknown`).
- `POST /api/analysis/simulate-utilization` — What-if paydown simulator (arithmetic only, no score prediction).

### Cases
- `GET /api/cases?status=&severity=` — Ordered improvement plan cases.
- `GET /api/cases/:id` — Full case detail with evidence, actions, verifications, disputes.
- `PATCH /api/cases/:id` — Update non-verified status (returns `400 PROOF_REQUIRED` if attempting manual `confirmed`).
- `POST /api/cases/:id/actions` — Record user action; computes estimated RBI re-check date; never marks `confirmed`.
- `GET /api/cases/:id/history` — Chronological merged timeline distinguishing user actions vs report verifications.

### Verification
- `POST /api/snapshots/:id/compare` — Compare target snapshot against `previousSnapshotId` (or preceding snapshot) and persist `case_verifications`.
- `GET /api/verifications` — List saved verification records for the user.

### Disputes
- `GET /api/disputes` — List user disputes enriched with 30-day RBI/2023-24/72 timeline aid.
- `POST /api/disputes` — Log a dispute (optionally linked to `caseId`).
- `PATCH /api/disputes/:id` — Update dispute status, dates, reference number, or notes.
- `GET /api/disputes/:id/letter` — Generate structured draft verification letter text.

### Payments
- `GET /api/payments` — List user's logged payment records.
- `POST /api/payments` — Log a payment record (stored in integer paise).

### Demo & Privacy
- `POST /api/demo/load` — Load/reset Priya Sharma's fictional demo profile for the current user.
- `GET /api/export` — Export all user-owned data as JSON attachment.
- `DELETE /api/account` — Permanently delete account and cascade all records.

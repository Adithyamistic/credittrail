# CreditTrail Architecture

## High-Level System Overview

```text
React + Vite Frontend (client/)
        │  fetch('/api/...', { credentials: 'include' })
        ▼
Express 5 REST API (server/src/app.js)
  ├── Middleware: Helmet, CORS, Rate Limiting, Cookie Parser, Zod Validation, JWT Auth
  ├── Controllers (thin HTTP adapters)
  ├── Services (pure domain logic — zero Express/SQL coupling)
  │     ├── analysis/        (utilization, profile completeness, 8 factors)
  │     ├── recommendations/ (9 deterministic rules, transparent prioritization)
  │     ├── verification/    (account matching, snapshot diff, RBI reporting cycle estimator)
  │     ├── disputes/        (30-day tracking aid, letter template generator)
  │     └── demo/            (Priya fictional persona loader)
  └── Repositories (parameterized SQLite queries, transactional writes, user_id scoping)
        │
        ▼
SQLite Database (better-sqlite3, WAL mode, FK cascades)
```

## Database Design (11 Tables)

| Table | Purpose | Key Constraints / Notes |
| --- | --- | --- |
| `users` | Account identity & preferences | `email UNIQUE COLLATE NOCASE`, `utilization_threshold` |
| `consents` | Versioned MVP disclaimer acknowledgments | `UNIQUE(user_id, consent_version)`, cascade delete |
| `report_snapshots` | Point-in-time credit report metadata | `bureau` CHECK, `score` NULL or 300–900, `data_source` (`manual`/`demo`) |
| `credit_accounts` | Accounts inside a snapshot | All money stored as `INTEGER *_paise`, no card numbers/PAN/Aadhaar |
| `enquiries` | Credit enquiries inside a snapshot | `recognition_status` (`recognized`/`unrecognized`/`unsure`) |
| `payment_records` | User-logged payment records | `amount_paise`, `payment_status` CHECK |
| `cases` | Prioritized improvement cases | `UNIQUE(user_id, dedupe_key)` for idempotent upsert |
| `case_evidence` | Field-level evidence rows for each case | FK to `cases` and `report_snapshots` |
| `case_actions` | User-reported actions & notes | Kept strictly separate from `case_verifications` |
| `case_verifications` | Snapshot-comparison proof records | Records `previous_snapshot_id`, `newer_snapshot_id`, status, evidence JSON |
| `disputes` | Bureau/lender dispute tracker | Optional `filed_date` & `case_id`, status CHECK |

## Monetary Precision Strategy

Every monetary amount is persisted as **integer paise** (`₹1 = 100 paise`).
- `rupeesToPaise()` parses decimal strings without floating-point multiplication bugs (so `0.1 + 0.2 === 0.30` exactly as `30` paise).
- `computeUtilizationPercent()` uses **BigInt basis points** (`(absBal * 10000n + lim / 2n) / lim`) for exact half-up rounding to 2 decimal places.
- `computeReductionPaise()` floors the target max balance so the resulting utilization after repayment is guaranteed to be `<= targetPercent`.

## Security & Isolation Trade-offs

- **Auth storage:** JWT stored in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in production) to protect tokens from XSS `localStorage` access.
- **Data isolation:** Every read, update, compare, export, and delete query filters explicitly by `req.user.id`. Foreign IDs in request bodies or URLs return `404` if owned by another user.
- **Proof-not-checkboxes enforcement:** The backend rejects `PATCH /api/cases/:id` with `{ status: "confirmed" }` (`400 PROOF_REQUIRED`) unless the case is already confirmed via report verification.
- **Safe logging:** `logger.js` avoids logging request bodies, cookies, tokens, passwords, or financial figures.
- **Why SQLite?** Zero external infrastructure for reviewers running the ZIP locally, transactional ACID guarantees, and easy swap to PostgreSQL via the repository layer.

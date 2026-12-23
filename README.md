# CreditTrail

> **Know what to fix first. Know whether it got fixed.**

CreditTrail is a full-stack web application built for the **Sure Financial** Full Stack Developer hiring assignment (*"Create a solution that helps users improve their credit score"*).

Unlike generic credit-score dashboards or repayment calculators, CreditTrail turns credit report information into an **ordered set of actionable cases** and tracks each case until a **subsequent report snapshot confirms whether the change actually occurred**.

**Core principle — Proof, not checkboxes:** Recording an action (such as paying an overdue balance or filing a dispute) never automatically marks a case resolved. CreditTrail separates user-reported actions from report-verified outcomes.

---

## Features Implemented

### P0 (Essential MVP)
- **Authentication & Isolation:** Register, login, logout, protected routes, bcrypt password hashing, JWT inside HTTP-only cookies (`SameSite=Lax`, `Secure` in production), strict `user_id` scoping on every database query.
- **One-Click Fictional Demo Mode:** Explore Priya Sharma's fictional Mumbai borrower profile (age 29, salaried, future home-loan goal) with two CIBIL snapshots (`2026-10-31` and `2026-12-16`), 4+ cases, one **confirmed** improvement, one **unresolved** overdue concern, and one **awaiting newer report** enquiry check. All demo data is clearly labelled fictional and resettable.
- **Manual Credit Report Snapshots:** Enter bureau (`CIBIL`, `Experian`, `Equifax`, `CRIF High Mark`), report date, optional score (300–900), accounts, repayment history strings, discrepancy flags, and enquiries. Zero unnecessary sensitive fields (no card numbers, CVV, PIN, OTP, PAN, or Aadhaar).
- **Exact Credit Profile Analysis:** Integer-paise monetary storage (`INTEGER`), BigInt basis-point utilization math, individual & partial aggregate utilization, over-limit detection (>100%), data completeness scoring, and all 8 credit profile factors broken down into **Established / Inferred / Unknown**.
- **Deterministic Rule-Based Recommendation Engine:** Zero LLM calls for financial advice. Implements all 9 rules (Overdue, High Utilization, Unrecognized Enquiry, Account Not Mine, Potential Duplicate, Closed Account Still Active, No Credit History / NA-NH, Multiple Recent Enquiries, Missing Data).
- **Prioritized Improvement Plan:** Transparent workflow ordering by category band, severity, urgency, and confidence with deterministic tie-breaking.
- **Case Management & Action Log:** View evidence, why it matters, recommended next steps, limitations, estimated re-check dates, action recording, and merged chronological history. API enforces `PROOF_REQUIRED` (`400`) if someone attempts to manually confirm a case without report comparison.
- **Snapshot Comparison & Verification Loop:** Side-by-side comparison matching accounts by stable `external_reference` first (cautious heuristic fallback flagged ambiguous for manual review). Detects cross-bureau comparisons with an explicit warning.
- **Privacy & Data Management:** Consent record, configurable educational utilization guideline, JSON data export (`GET /api/export`), and permanent account deletion (`DELETE /api/account`).

### P1 (Included Bonus Features)
- **Payments & Utilization What-If Simulator:** Transparent arithmetic simulation of paying down card balances before the next reporting cycle (explicitly disclaims score predictions and warns minimum due ≠ full balance).
- **Dispute Tracker & 30-Day Timeline Aid:** Logs bureau/lender complaints, reference numbers, statuses, and informational 30-calendar-day tracking referencing RBI/2023-24/72 (Oct 26, 2023).
- **Dispute Letter Generator:** Copyable structured verification/rectification letter draft for lenders or bureaus.

### P2 (Explicitly Deferred)
Live bureau integrations, bank/AA feeds, automated PDF parsing, credit-score prediction, AI chatbots, loan marketplaces, real payment processing, and native mobile apps are intentionally excluded from this MVP.

---

## Technology Stack

- **Frontend:** React 19, Vite 7, React Router 7, Lucide icons, responsive custom CSS design system (`tokens.css` + `global.css`)
- **Backend:** Node.js (v24), Express 5, Zod 4 validation, bcrypt, jsonwebtoken, cookie-parser, helmet, cors, express-rate-limit
- **Database:** SQLite via `better-sqlite3` with WAL mode, foreign keys, indexes, transactions, and parameterized SQL
- **Testing:** Vitest, Supertest, React Testing Library, jsdom

---

## Prerequisites

- **Node.js** 20+ (tested on v24.11.0)
- **npm** 10+ (tested on v11.6.1)

---

## Installation & Setup

1. **Install dependencies** (from the project root):
   ```bash
   npm run install:all
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` in the project root and set a strong `JWT_SECRET`:
   ```bash
   cp .env.example .env
   ```
   (Windows PowerShell: `Copy-Item .env.example .env`)

3. **Initialize the SQLite database:**
   ```bash
   npm --prefix server run db:init
   ```
   By default, the database is created at `server/data/credittrail.sqlite` (excluded from Git via `.gitignore`).

---

## Running the Application

Open two terminals from the project root:

**Terminal 1 — Backend API (`http://localhost:4000`):**
```bash
npm run dev:server
```

**Terminal 2 — Frontend UI (`http://localhost:5173`):**
```bash
npm run dev:client
```

Vite automatically proxies `/api` requests from `http://localhost:5173` to `http://localhost:4000`.

### Demo Mode Instructions
No pre-existing credentials are required:
1. Open `http://localhost:5173`.
2. Click **"Explore Priya's Fictional Demo"**.
3. CreditTrail creates an isolated local demo session, seeds Priya's two fictional CIBIL snapshots, runs the diagnosis & verification loop, and opens the dashboard.
4. Click **"Reset Demo Data"** in the amber demo banner at any time to restore the initial demo state.

---

## Running Tests & Production Build

```bash
# Run all backend tests (unit + API integration)
npm run test:server

# Run frontend tests (React Testing Library)
npm run test:client

# Build frontend for production
npm run build
```

See [docs/testing-report.md](docs/testing-report.md) for actual executed test results.

---

## Documentation Index

- [Architecture](docs/architecture.md)
- [Business & Financial Rules](docs/business-rules.md)
- [API Reference](docs/api.md)
- [Regulatory Research Notes](docs/research-notes.md)
- [Testing Report](docs/testing-report.md)
- [Interview Guide & Demo Script](docs/interview-guide.md)

---

## Known Limitations

- All credit report data is manually entered or fictional demo data; CreditTrail has no live connection to CIBIL, Experian, Equifax, or CRIF High Mark.
- Scores are never predicted or guaranteed; bureau scoring models are proprietary and differ across bureaus.
- Dispute timelines and reporting reference dates are informational tracking aids, not legal advice or guaranteed bureau update dates.
- SQLite is ideal for a single-node hiring-assignment MVP; production multi-user deployment would migrate to PostgreSQL, HTTPS-only cookies, CSRF tokens, and managed secret rotation.

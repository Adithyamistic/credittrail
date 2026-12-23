# CreditTrail — Interview Preparation Guide

## 1. Product Questions

- **What problem does CreditTrail solve?** Borrowers can view a credit score or raw report PDF, yet still struggle to know which entries matter most, what concrete step to take, when to check again, and whether the action actually showed up in a newer report.
- **Why is this different from a generic credit-score dashboard?** Generic dashboards display a score gauge and tips. CreditTrail models the complete **action → wait for reporting cycle → re-check → verify** case lifecycle.
- **Why "Proof, not checkboxes"?** Self-reported actions are not verified outcomes. Paying a card today does not guarantee it has propagated to CIBIL yet, and a dispute filed does not mean the status changed. Our backend literally rejects manually marking a case `confirmed` (`400 PROOF_REQUIRED`).
- **Why avoid score prediction?** Bureau scoring models (CIBIL, Experian, Equifax, CRIF High Mark) are proprietary and opaque. Inventing "+40 points" destroys user trust and is financially irresponsible.
- **Why manual report entry instead of live bureau scraping?** Official bureau APIs require regulated partnerships/consents beyond an MVP hiring assignment. Manual structured snapshots keep the scope honest, private, and verifiable.

## 2. Financial Questions

- **Credit score vs. credit report:** A credit report is the factual record of accounts, balances, limits, repayment histories, and enquiries. A credit score (300–900) is a bureau's numeric summary derived from that report.
- **Credit utilization:** `outstanding_balance / credit_limit × 100` for active revolving cards. Missing or zero limits are excluded (marked *partial*) so we never divide by zero or fake a 0% ratio.
- **Total due vs. minimum due:** Paying only the minimum due prevents a missed-payment flag for that cycle, but interest accrues on the unpaid balance and reported utilization stays high.
- **NA/NH:** *Not Applicable / No History* — means insufficient recent credit history to generate a score. It is not automatically a "bad" score.
- **Why scores differ across bureaus:** Different lender reporting coverage, different update cycles, and proprietary scoring formulas across CIBIL, Experian, Equifax, and CRIF High Mark.

## 3. Technical Questions

- **Why React + Express + SQLite?** Fast, clean separation of frontend/backend, zero external DB setup so reviewers can run the project immediately from a ZIP, and repository modules allow migrating to PostgreSQL easily.
- **How do you prevent floating-point errors?** All monetary amounts are stored as **integer paise** (`₹1 = 100 paise`). Utilization percentages use **BigInt basis points** rounded half-up to 2 decimals.
- **How is user data isolated?** JWT sits in an `httpOnly` cookie (`SameSite=Lax`). Middleware resolves `req.user.id`, and every repository query filters strictly by `user_id` — accessing another user's ID returns `404`.
- **How does the recommendation engine work?** Nine deterministic, testable pure functions (`recommendationEngine.js`) — zero LLM calls for financial decisions — ordered by transparent workflow bands + severity/urgency/confidence tie-breakers.
- **How does snapshot matching handle ambiguity?** Exact case-insensitive `external_reference` match first; otherwise cautious `(lender_name, account_type)` fallback marked `ambiguous: true`, pushing the case to `needs_manual_review`.

## 4. Pitches & Demo Script

### 60-Second Intro
> "CreditTrail is a credit-improvement workflow built around one principle: **proof, not checkboxes**. Most tools show a score gauge and generic tips. CreditTrail lets an Indian borrower enter a credit report snapshot, turns it into a prioritized set of evidence-backed cases using deterministic rules — no score prediction or LLM guesswork — tracks the user's actions and disputes against RBI reporting cycles, and only marks a case **confirmed** when a newer report snapshot actually shows the change."

### 3-Minute Live Demo Script
1. **Landing (`/`):** Highlight the tagline and click **"Explore Priya's Fictional Demo"**.
2. **Dashboard (`/dashboard`):** Point out the amber Fictional Demo banner, exact utilization bars (with the 30% guideline marker), completeness score, and the **Established / Inferred / Unknown** table across all 8 factors.
3. **Improvement Plan (`/plan`):** Show deterministic priority ordering (Overdue → Unrecognized Enquiry → Closed-Still-Active → High Utilization → Enquiries) and filter by status.
4. **Case Detail (`/cases/:id`):** Open the HDFC card or Axis loan case. Show the evidence, record an action, and point out the warning that recording an action moves it to **awaiting newer report**, never auto-confirmed.
5. **Progress & Verify (`/progress`):** Run comparison between Oct 31 and Dec 16 snapshots. Show HDFC card **confirmed** (78% → 28%), Axis loan **unresolved**, and score-attribution caveat.
6. **Disputes (`/disputes`) & Planner (`/planner`):** Show the 30-day RBI/2023-24/72 tracking aid, open the Draft Dispute Letter modal, and run a quick what-if paydown calculation.

## 5. Five Most Important Files to Know Before the Interview
1. `server/src/utils/money.js` — Integer paise conversion & BigInt utilization math.
2. `server/src/services/recommendations/recommendationEngine.js` — All 9 deterministic rules + prioritization.
3. `server/src/services/verification/comparisonService.js` — Snapshot diffing, cautious matching, and case verification.
4. `server/src/controllers/caseController.js` — Enforces the `PROOF_REQUIRED` invariant.
5. `server/src/services/demo/demoService.js` — Priya's end-to-end two-snapshot verification scenario.

## 6. Honest Answers About Limitations
- "I did **not** build a live CIBIL API integration or automated PDF parser; those require regulated partnerships and were intentionally deferred as P2 so the core verification workflow is rock solid."
- "I did **not** build an AI score predictor, because bureau algorithms are proprietary and fake predictions mislead borrowers."
- "For production scale, I would move from SQLite to PostgreSQL, add CSRF double-submit protection alongside `SameSite=Lax`, run behind HTTPS with `COOKIE_SECURE=true`, and add Playwright E2E tests in CI."

# Business & Financial Rules

## 1. Credit Score Rules
- Accepted range: integer `300` to `900`, optional.
- Bureaus supported: `CIBIL`, `Experian`, `Equifax`, `CRIF High Mark`.
- Scores are shown **only** when entered by the user or clearly labelled fictional demo data.
- CreditTrail never predicts a future score, invents score deltas, or guarantees that an action produces a specific score change.

## 2. Credit Utilization Rules
- Formula (active credit card with valid positive limit): `outstanding_balance_paise / credit_limit_paise * 100`.
- Aggregate utilization: `sum(known card balances) / sum(known card limits) * 100`.
- Cards with missing (`null`), zero (`0`), or negative limits are **excluded** and never treated as zero.
- If any active card is excluded, aggregate utilization is explicitly flagged `isPartial: true`.
- Utilization > 100% is flagged `isOverLimit: true`.
- Default `30%` target is configurable (`5%–90%` in Settings) and always labelled an **educational guideline**, never an official universal CIBIL cutoff.

## 3. Payment Behaviour Rules
- Minimum amount due is explicitly distinguished from total amount due / full balance.
- CreditTrail never advises missing payments or gaming reporting grace periods.

## 4. Discrepancies & Enquiries
- Unrecognized enquiries are flagged for verification — **never** automatically called fraud.
- Accounts flagged "not mine" or "closed but active" are treated as **potential discrepancies** requiring verification against lender records / NOCs.

## 5. Nine Deterministic Recommendation Rules

| Rule ID | Trigger | Priority Band |
| --- | --- | --- |
| `R1_OVERDUE` | `account_status === 'overdue'`, `overdue_amount_paise > 0`, or non-zero DPD marker | 1 (Serious overdue / delinquency) |
| `R4_NOT_MINE` | `ownership_status === 'not_mine'` or `user_marked_not_mine` | 2 (Identity / ownership discrepancy) |
| `R3_UNRECOGNIZED_ENQUIRY` | Enquiry `recognition_status === 'unrecognized'` | 2 (Identity / ownership discrepancy) |
| `R6_CLOSED_STILL_ACTIVE` | `user_marked_closed` and `account_status !== 'closed'` | 3 (Potential inaccurate entry) |
| `R5_DUPLICATE_ACCOUNT` | Duplicate external reference or matching lender/type/balance/open date | 3 (Potential inaccurate entry) |
| `R2_HIGH_UTILIZATION` | Active card utilization > configurable educational threshold | 5 (High revolving utilization) |
| `R8_MULTIPLE_ENQUIRIES` | 3+ supplied enquiries (no universal "harmful count" claimed) | 6 (Recent enquiries) |
| `R7_NO_HISTORY` | 0 supplied accounts (explains NA/NH without pressuring borrowing) | 7 (History education) |
| `R9_MISSING_DATA` | Missing card limit or account balance (never treated as negative score factor) | 7 (Data completeness) |

Tie-breaking order: `priority_rank ASC`, `priority_score DESC`, `rule_code ASC`, `dedupe_key ASC`.

## 6. Verification Loop Rules
1. Exact case-insensitive `external_reference` match is attempted first.
2. When missing, cautious `(lender_name, account_type)` fallback marks matches `ambiguous: true` and routes affected cases to `needs_manual_review`.
3. Cross-bureau comparisons include an explicit `bureauWarning`.
4. User actions move cases to `action_planned`, `action_reported_complete`, or `awaiting_report` — **never** `confirmed`.
5. Only `POST /api/snapshots/:id/compare` persists `case_verifications` and marks cases `confirmed`, `unresolved`, `awaiting_report`, or `needs_manual_review`.

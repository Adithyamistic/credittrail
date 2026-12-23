# Regulatory & Product Research Notes

All regulatory references below were verified against Reserve Bank of India (RBI) sources before implementing date estimation and dispute tracking logic.

## 1. Credit Information Reporting Reference Dates (9th, 16th, 23rd, Month-End)

- **Status:** Verified framework (transitioning from fortnightly reporting introduced in August 2024 circular `RBI/2024-25/60`, `DoR.FIN.REC.No.32/20.16.056/2024-25`, to four-times-a-month reference dates).
- **Relevant Directions:** *Reserve Bank of India (Commercial Banks – Credit Information Reporting) Amendment Directions, 2025* and corresponding directions for other regulated Credit Institutions (effective **July 1, 2026**).
- **Reference Dates:**
  - **9th**, **16th**, and **23rd** of each month: incremental/updated credit information submissions.
  - **Last day of the month (month-end):** full file containing all active accounts and accounts ended since the last reference date, submitted by the **5th day of the next month**.
- **Scope:** Regulated Credit Institutions (Commercial Banks, SFBs, RRBs, Co-operative Banks, NBFCs, AIFIs) reporting to Credit Information Companies (CIBIL, Experian, Equifax, CRIF High Mark).
- **How CreditTrail uses this:** `reportingCycleService.js` selects the next reference date strictly after an action date and adds a conservative **5-calendar-day ingestion buffer** to display an *estimated re-check date*.
- **Important Caveat:** CreditTrail **never guarantees** that an account will update on a bureau report by that date, because lender submission timing and bureau processing differ.

## 2. 30-Calendar-Day Dispute Resolution Timeline

- **Source:** `RBI/2023-24/72` (`DoR.FIN.REC.48/20.16.003/2023-24`), dated **October 26, 2023** (*"Framework for compensation to customers for delayed updation/rectification of credit information"*).
- **Key Operational Facts:**
  - Complaints regarding updation/rectification of credit information carry a **30-calendar-day** resolution timeline from initial filing with a Credit Institution (CI) or Credit Information Company (CIC).
  - Within that 30-day window, CIs typically have up to **21 calendar days** to verify and forward corrected data to CICs.
  - The circular provides for ₹100 per calendar day compensation for delays attributable to CIs/CICs beyond 30 days, with escalation possible via the RBI Integrated Ombudsman Scheme.
- **How CreditTrail uses this:** Displayed strictly as an **informational tracking aid** showing elapsed days, a 21-day lender checkpoint, and a 30-day target date. CreditTrail does **not** automatically declare a legal violation, assert compensation entitlement, or provide legal advice.

## 3. Credit Utilization Educational Guideline (30%)

- Credit bureaus in India do not publish an official universal "30% cutoff" formula.
- CreditTrail uses 30% strictly as a **configurable educational guideline** (`5%–90%` user setting) and explains this directly in the UI and API responses.

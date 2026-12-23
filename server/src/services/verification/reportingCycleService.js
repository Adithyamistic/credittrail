import { addCalendarDays, formatUtcDate, lastDayOfMonth, parseUtcDate } from '../../utils/dates.js';

/**
 * RBI Credit Information Reporting reference-date estimator.
 *
 * Verified regulatory context:
 * - Under RBI Credit Information Reporting Amendment Directions (issued 2025,
 *   effective July 1, 2026), Credit Institutions report reference data for the
 *   9th, 16th, 23rd, and last day (month-end) of each month.
 * - Full files as of month-end are due by the 5th of the next month; interim
 *   dates (9th, 16th, 23rd) carry incremental updates.
 *
 * IMPORTANT: CreditTrail NEVER guarantees a bureau report will reflect a change
 * by this date. Bureau ingestion lag, lender processing cycles, and billing
 * statement dates vary. We add a conservative buffer and label this strictly as
 * an estimated re-check window.
 */
export const REPORTING_REGULATION_META = {
  verified: true,
  effectiveDate: '2026-07-01',
  referenceDays: [9, 16, 23, 'month_end'],
  monthEndFullFileDueDay: 5,
  scope:
    'Regulated Credit Institutions (Commercial Banks, SFBs, RRBs, Co-operative Banks, NBFCs, AIFIs) reporting to CICs in India.',
  caveat:
    'Reference dates indicate when lenders prepare submissions, not guaranteed instant updates on your bureau report. Allow processing buffer before pulling a newer report.',
};

/**
 * Given an action/event date (YYYY-MM-DD), find the next RBI reporting reference
 * date strictly after it, and suggest an estimated re-check date (+5 calendar
 * days ingestion buffer).
 */
export function estimateNextRecheckDate(fromIsoDate) {
  const dt = parseUtcDate(fromIsoDate);
  const year = dt.getUTCFullYear();
  const month = dt.getUTCMonth();
  const day = dt.getUTCDate();
  const monthEnd = lastDayOfMonth(year, month);

  const candidates = [9, 16, 23, monthEnd];
  let refDate;
  let refLabel;

  const nextDay = candidates.find((c) => c > day);
  if (nextDay !== undefined) {
    refDate = formatUtcDate(new Date(Date.UTC(year, month, nextDay)));
    refLabel = nextDay === monthEnd ? 'month-end full file' : `${ordinal(nextDay)} incremental`;
  } else {
    // Move to the 9th of next month
    const nextMonthDate = new Date(Date.UTC(year, month + 1, 9));
    refDate = formatUtcDate(nextMonthDate);
    refLabel = '9th incremental (next month)';
  }

  // Add a conservative 5-day processing/ingestion buffer
  const suggestedDate = addCalendarDays(refDate, 5);

  return {
    referenceDate: refDate,
    referenceLabel: refLabel,
    suggestedRecheckDate: suggestedDate,
    basis: `Estimated from RBI reporting reference cycle (${refLabel} ref: ${refDate}, +5 days buffer). Not a guaranteed update date.`,
  };
}

/**
 * Dispute tracking aid based on RBI/2023-24/72 (Oct 26, 2023).
 * 30 calendar days from initial complaint filing date with CI/CIC.
 * Informational tracking aid only — NOT a legal determination.
 */
export function computeDisputeTimeline(filedIsoDate, todayIso) {
  if (!filedIsoDate) {
    return {
      hasFilingDate: false,
      targetResolutionDate: null,
      ciInternalCheckpointDate: null,
      daysElapsed: null,
      daysRemaining: null,
      isPast30Days: false,
      note: 'Enter a complaint filing date to activate the 30-calendar-day tracking aid.',
    };
  }

  const ciCheckpoint = addCalendarDays(filedIsoDate, 21);
  const targetResolutionDate = addCalendarDays(filedIsoDate, 30);

  const startMs = parseUtcDate(filedIsoDate).getTime();
  const nowMs = parseUtcDate(todayIso).getTime();
  const daysElapsed = Math.max(0, Math.round((nowMs - startMs) / (24 * 60 * 60 * 1000)));
  const daysRemaining = 30 - daysElapsed;

  return {
    hasFilingDate: true,
    ciInternalCheckpointDate: ciCheckpoint,
    targetResolutionDate,
    daysElapsed,
    daysRemaining,
    isPast30Days: daysElapsed > 30,
    note:
      daysElapsed > 30
        ? 'More than 30 calendar days have passed since the entered filing date. Under RBI/2023-24/72 (Oct 26, 2023), credit-information complaints generally carry a 30-calendar-day resolution timeline; this tracker is an informational aid and does not constitute a legal determination.'
        : 'Based on RBI/2023-24/72 (Oct 26, 2023), credit-information complaints generally follow a 30-calendar-day timeline (typically ~21 days for the lender and remaining days for the bureau). This tracker is an informational aid only.',
  };
}

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

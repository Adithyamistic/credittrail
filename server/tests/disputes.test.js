import { describe, expect, it } from 'vitest';
import {
  computeDisputeTimeline,
  estimateNextRecheckDate,
} from '../src/services/verification/reportingCycleService.js';
import { generateDisputeLetter } from '../src/services/disputes/disputeService.js';

describe('RBI reporting cycle & dispute timeline helpers', () => {
  it('estimates next RBI reference date (9th, 16th, 23rd, month-end) + buffer', () => {
    expect(estimateNextRecheckDate('2026-11-02').referenceDate).toBe('2026-11-09');
    expect(estimateNextRecheckDate('2026-11-10').referenceDate).toBe('2026-11-16');
    expect(estimateNextRecheckDate('2026-11-18').referenceDate).toBe('2026-11-23');
    expect(estimateNextRecheckDate('2026-11-25').referenceDate).toBe('2026-11-30');
    expect(estimateNextRecheckDate('2026-12-31').referenceDate).toBe('2027-01-09');
  });

  it('tracks 30-calendar-day dispute window accurately', () => {
    const within = computeDisputeTimeline('2026-12-01', '2026-12-16');
    expect(within.hasFilingDate).toBe(true);
    expect(within.daysElapsed).toBe(15);
    expect(within.daysRemaining).toBe(15);
    expect(within.isPast30Days).toBe(false);
    expect(within.targetResolutionDate).toBe('2026-12-31');

    const overdue = computeDisputeTimeline('2026-11-01', '2026-12-16');
    expect(overdue.isPast30Days).toBe(true);
    expect(overdue.daysElapsed).toBe(45);
  });

  it('handles missing filing date without throwing', () => {
    const res = computeDisputeTimeline(null, '2026-12-16');
    expect(res.hasFilingDate).toBe(false);
    expect(res.targetResolutionDate).toBeNull();
  });

  it('generates structured dispute draft letter with non-legal disclaimer', () => {
    const letter = generateDisputeLetter(
      {
        bureau: 'CIBIL',
        lender_name: 'Bajaj Finserv CD Loan (Demo)',
        dispute_type: 'closed_account_active',
        filed_date: '2026-11-28',
        reference_number: 'DEMO-REF-123',
        resolution_notes: 'Closed with NOC in Aug 2026.',
      },
      'Priya Sharma'
    );
    expect(letter).toContain('DEMO-REF-123');
    expect(letter).toContain('RBI/2023-24/72');
    expect(letter).toContain('not legal advice');
  });
});

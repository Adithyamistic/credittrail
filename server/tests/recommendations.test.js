import { describe, expect, it } from 'vitest';
import { generateRecommendations } from '../src/services/recommendations/recommendationEngine.js';

const baseSnapshot = {
  id: 1,
  bureau: 'CIBIL',
  report_date: '2026-10-31',
  data_source: 'manual',
};

describe('Rule-based recommendation engine', () => {
  it('Rule 7: returns NA/NH educational case when no accounts exist', () => {
    const recs = generateRecommendations({
      snapshot: baseSnapshot,
      accounts: [],
      enquiries: [],
    });
    expect(recs).toHaveLength(1);
    expect(recs[0].rule_code).toBe('R7_NO_HISTORY');
  });

  it('returns no warning cases for a clean, low-utilization profile', () => {
    const recs = generateRecommendations({
      snapshot: baseSnapshot,
      accounts: [
        {
          id: 1,
          external_reference: 'CC1',
          account_type: 'credit_card',
          lender_name: 'Clean Card',
          ownership_status: 'individual',
          account_status: 'active',
          credit_limit_paise: 10000000,
          outstanding_balance_paise: 1500000,
          overdue_amount_paise: 0,
          payment_history: '000,000,000',
        },
      ],
      enquiries: [],
    });
    expect(recs).toHaveLength(0);
  });

  it('orders competing cases deterministically: overdue > identity/discrepancy > closed-active > high util > enquiries', () => {
    const recs = generateRecommendations({
      snapshot: baseSnapshot,
      accounts: [
        {
          id: 1,
          external_reference: 'CC1',
          account_type: 'credit_card',
          lender_name: 'High Util Card',
          ownership_status: 'individual',
          account_status: 'active',
          credit_limit_paise: 10000000,
          outstanding_balance_paise: 7000000,
          overdue_amount_paise: 0,
          payment_history: '000',
        },
        {
          id: 2,
          external_reference: 'PL1',
          account_type: 'personal_loan',
          lender_name: 'Late Loan',
          ownership_status: 'individual',
          account_status: 'overdue',
          credit_limit_paise: null,
          outstanding_balance_paise: 20000000,
          overdue_amount_paise: 1500000,
          payment_history: '030',
        },
        {
          id: 3,
          external_reference: 'UK1',
          account_type: 'personal_loan',
          lender_name: 'Unknown Loan',
          ownership_status: 'not_mine',
          account_status: 'active',
          credit_limit_paise: null,
          outstanding_balance_paise: 5000000,
          user_marked_not_mine: 1,
        },
        {
          id: 4,
          external_reference: 'CD1',
          account_type: 'consumer_durable_loan',
          lender_name: 'Closed CD Loan',
          ownership_status: 'individual',
          account_status: 'active',
          credit_limit_paise: null,
          outstanding_balance_paise: 0,
          user_marked_closed: 1,
        },
      ],
      enquiries: [
        { lender_name: 'Bank A', enquiry_type: 'loan', enquiry_date: '2026-10-01', recognition_status: 'recognized' },
        { lender_name: 'Bank B', enquiry_type: 'loan', enquiry_date: '2026-10-05', recognition_status: 'recognized' },
        { lender_name: 'Bank C', enquiry_type: 'card', enquiry_date: '2026-10-10', recognition_status: 'unrecognized' },
      ],
      thresholdPercent: 30,
    });

    const codes = recs.map((r) => r.rule_code);
    expect(codes[0]).toBe('R1_OVERDUE');
    expect(codes.indexOf('R4_NOT_MINE')).toBeLessThan(codes.indexOf('R6_CLOSED_STILL_ACTIVE'));
    expect(codes.indexOf('R6_CLOSED_STILL_ACTIVE')).toBeLessThan(codes.indexOf('R2_HIGH_UTILIZATION'));
    expect(codes.indexOf('R2_HIGH_UTILIZATION')).toBeLessThan(codes.indexOf('R8_MULTIPLE_ENQUIRIES'));
  });

  it('Rule 5 & Rule 9: flags potential duplicate accounts and missing limits', () => {
    const recs = generateRecommendations({
      snapshot: baseSnapshot,
      accounts: [
        {
          id: 1,
          external_reference: 'DUP-01',
          account_type: 'credit_card',
          lender_name: 'Bank X Card',
          account_status: 'active',
          credit_limit_paise: null,
          outstanding_balance_paise: 500000,
        },
        {
          id: 2,
          external_reference: 'DUP-01',
          account_type: 'credit_card',
          lender_name: 'Bank X Card',
          account_status: 'active',
          credit_limit_paise: null,
          outstanding_balance_paise: 500000,
        },
      ],
      enquiries: [],
    });
    const codes = recs.map((r) => r.rule_code);
    expect(codes).toContain('R5_DUPLICATE_ACCOUNT');
    expect(codes).toContain('R9_MISSING_DATA');
  });
});

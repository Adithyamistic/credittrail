import { describe, expect, it } from 'vitest';
import { compareSnapshots } from '../src/services/verification/comparisonService.js';

describe('Snapshot comparison & verification engine', () => {
  const prevSnap = { id: 1, bureau: 'CIBIL', report_date: '2026-10-31', score: 680, data_source: 'manual' };
  const nextSnap = { id: 2, bureau: 'CIBIL', report_date: '2026-12-16', score: 705, data_source: 'manual' };

  it('confirms utilization drop and closed account status while keeping unresolved overdue open', () => {
    const result = compareSnapshots({
      previousSnapshot: prevSnap,
      previousAccounts: [
        {
          id: 1,
          external_reference: 'CC-1',
          account_type: 'credit_card',
          lender_name: 'HDFC Card',
          account_status: 'active',
          credit_limit_paise: 10000000,
          outstanding_balance_paise: 7000000,
          overdue_amount_paise: 0,
        },
        {
          id: 2,
          external_reference: 'CD-1',
          account_type: 'consumer_durable_loan',
          lender_name: 'Bajaj CD',
          account_status: 'active',
          outstanding_balance_paise: 0,
          overdue_amount_paise: 0,
        },
        {
          id: 3,
          external_reference: 'PL-1',
          account_type: 'personal_loan',
          lender_name: 'Axis Loan',
          account_status: 'overdue',
          outstanding_balance_paise: 15000000,
          overdue_amount_paise: 1000000,
          payment_history: '030',
        },
      ],
      newerSnapshot: nextSnap,
      newerAccounts: [
        {
          id: 11,
          external_reference: 'CC-1',
          account_type: 'credit_card',
          lender_name: 'HDFC Card',
          account_status: 'active',
          credit_limit_paise: 10000000,
          outstanding_balance_paise: 2500000,
          overdue_amount_paise: 0,
        },
        {
          id: 12,
          external_reference: 'CD-1',
          account_type: 'consumer_durable_loan',
          lender_name: 'Bajaj CD',
          account_status: 'closed',
          outstanding_balance_paise: 0,
          overdue_amount_paise: 0,
        },
        {
          id: 13,
          external_reference: 'PL-1',
          account_type: 'personal_loan',
          lender_name: 'Axis Loan',
          account_status: 'overdue',
          outstanding_balance_paise: 14500000,
          overdue_amount_paise: 1000000,
          payment_history: '030',
        },
      ],
      existingCases: [
        { id: 101, rule_code: 'R2_HIGH_UTILIZATION', title: 'High util', status: 'awaiting_report', linked_account_ref: 'CC-1', linked_lender_name: 'HDFC Card' },
        { id: 102, rule_code: 'R6_CLOSED_STILL_ACTIVE', title: 'Closed active', status: 'awaiting_report', linked_account_ref: 'CD-1', linked_lender_name: 'Bajaj CD' },
        { id: 103, rule_code: 'R1_OVERDUE', title: 'Overdue loan', status: 'action_planned', linked_account_ref: 'PL-1', linked_lender_name: 'Axis Loan' },
      ],
      thresholdPercent: 30,
    });

    const byId = Object.fromEntries(result.caseEvaluations.map((c) => [c.caseId, c]));
    expect(byId[101].verificationStatus).toBe('confirmed');
    expect(byId[102].verificationStatus).toBe('confirmed');
    expect(byId[103].verificationStatus).toBe('unresolved');
    expect(result.sameBureau).toBe(true);
    expect(result.scoreNote).toMatch(/does not attribute a score change solely/i);
  });

  it('flags cross-bureau comparisons with an explicit warning', () => {
    const res = compareSnapshots({
      previousSnapshot: prevSnap,
      previousAccounts: [],
      newerSnapshot: { ...nextSnap, bureau: 'Experian' },
      newerAccounts: [],
      existingCases: [],
    });
    expect(res.sameBureau).toBe(false);
    expect(res.bureauWarning).toMatch(/different bureaus/i);
  });

  it('flags ambiguous heuristic match and missing fields as needs_manual_review', () => {
    const res = compareSnapshots({
      previousSnapshot: prevSnap,
      previousAccounts: [
        {
          id: 1,
          external_reference: '',
          account_type: 'credit_card',
          lender_name: 'ICICI Card',
          account_status: 'active',
          credit_limit_paise: 8000000,
          outstanding_balance_paise: 6000000,
        },
      ],
      newerSnapshot: nextSnap,
      newerAccounts: [
        {
          id: 2,
          external_reference: '',
          account_type: 'credit_card',
          lender_name: 'ICICI Card',
          account_status: 'active',
          credit_limit_paise: null,
          outstanding_balance_paise: 2000000,
        },
      ],
      existingCases: [
        {
          id: 201,
          rule_code: 'R2_HIGH_UTILIZATION',
          title: 'High util',
          status: 'open',
          linked_account_ref: '',
          linked_lender_name: 'ICICI Card',
        },
      ],
    });
    expect(res.accountDiffs[0].ambiguous).toBe(true);
    expect(res.caseEvaluations[0].verificationStatus).toBe('needs_manual_review');
  });
});

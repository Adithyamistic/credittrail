import { paiseToRupees } from '../../utils/money.js';
import { calculateUtilization } from './utilizationService.js';

/**
 * Analyze a single report snapshot deterministically.
 */
export function analyzeSnapshot(snapshot, accounts = [], enquiries = [], thresholdPercent = 30) {
  const utilization = calculateUtilization(accounts, thresholdPercent);

  const activeAccounts = accounts.filter((a) => a.account_status !== 'closed');
  const closedAccounts = accounts.filter((a) => a.account_status === 'closed');
  const creditCards = accounts.filter((a) => a.account_type === 'credit_card');
  const loans = accounts.filter((a) => a.account_type !== 'credit_card');

  let totalKnownBalancePaise = 0;
  let accountsWithBalance = 0;
  let accountsMissingBalance = 0;
  let totalOverduePaise = 0;
  let overdueAccountCount = 0;
  let missingFields = [];

  for (const acc of accounts) {
    if (Number.isSafeInteger(acc.outstanding_balance_paise)) {
      if (acc.account_status !== 'closed') {
        totalKnownBalancePaise += acc.outstanding_balance_paise;
      }
      accountsWithBalance += 1;
    } else {
      accountsMissingBalance += 1;
      missingFields.push({
        scope: 'account',
        label: acc.lender_name,
        field: 'outstanding_balance',
        message: `${acc.lender_name}: outstanding balance is missing.`,
      });
    }

    if (acc.account_type === 'credit_card' && acc.account_status !== 'closed') {
      if (!Number.isSafeInteger(acc.credit_limit_paise) || acc.credit_limit_paise <= 0) {
        missingFields.push({
          scope: 'account',
          label: acc.lender_name,
          field: 'credit_limit',
          message: `${acc.lender_name}: credit limit is missing or zero, so this card is excluded from utilization.`,
        });
      }
    }

    if (!acc.external_reference) {
      missingFields.push({
        scope: 'account',
        label: acc.lender_name,
        field: 'external_reference',
        message: `${acc.lender_name}: account reference/nickname is missing (makes future snapshot matching less certain).`,
      });
    }

    if (!acc.payment_history) {
      missingFields.push({
        scope: 'account',
        label: acc.lender_name,
        field: 'payment_history',
        message: `${acc.lender_name}: historical repayment string (e.g. DPD) was not supplied.`,
      });
    }

    const hasOverdue =
      acc.account_status === 'overdue' ||
      (Number.isSafeInteger(acc.overdue_amount_paise) && acc.overdue_amount_paise > 0) ||
      hasDelinquencyMarker(acc.payment_history);

    if (hasOverdue) {
      overdueAccountCount += 1;
      if (Number.isSafeInteger(acc.overdue_amount_paise) && acc.overdue_amount_paise > 0) {
        totalOverduePaise += acc.overdue_amount_paise;
      }
    }
  }

  // Snapshot-level completeness checks
  if (!snapshot) {
    return {
      hasSnapshot: false,
      utilization,
      totals: {
        accountCount: 0,
        activeAccountCount: 0,
        closedAccountCount: 0,
        creditCardCount: 0,
        loanCount: 0,
        enquiryCount: 0,
        unrecognizedEnquiryCount: 0,
        overdueAccountCount: 0,
        totalKnownBalancePaise: 0,
        totalKnownBalance: 0,
        totalOverduePaise: 0,
        totalOverdue: 0,
        isBalancePartial: false,
      },
      completeness: {
        percent: 0,
        label: 'No snapshot',
        missingFields: [],
        note: 'Add a credit report snapshot to begin analysis. Missing data is never treated as a negative credit factor.',
      },
      bureauExplanation:
        'Credit bureaus (CIBIL, Experian, Equifax, CRIF High Mark) use proprietary scoring models and receive lender submissions on different schedules, so scores can differ across bureaus.',
    };
  }

  if (snapshot.score === null || snapshot.score === undefined) {
    missingFields.push({
      scope: 'snapshot',
      label: 'Report score',
      field: 'score',
      message: 'Credit score was not entered for this snapshot (optional).',
    });
  }

  // Compute transparent data completeness ratio
  const checks = [
    Boolean(snapshot.bureau),
    Boolean(snapshot.report_date),
    snapshot.score !== null && snapshot.score !== undefined,
  ];
  for (const acc of accounts) {
    checks.push(Number.isSafeInteger(acc.outstanding_balance_paise));
    checks.push(Boolean(acc.account_status && acc.account_status !== 'unknown'));
    checks.push(Boolean(acc.external_reference));
    checks.push(Boolean(acc.payment_history));
    if (acc.account_type === 'credit_card' && acc.account_status !== 'closed') {
      checks.push(Number.isSafeInteger(acc.credit_limit_paise) && acc.credit_limit_paise > 0);
    }
  }
  const passed = checks.filter(Boolean).length;
  const completenessPercent = checks.length > 0 ? Math.round((passed / checks.length) * 100) : 0;

  const unrecognizedEnquiryCount = enquiries.filter(
    (e) => e.recognition_status === 'unrecognized'
  ).length;

  return {
    hasSnapshot: true,
    snapshotId: snapshot.id,
    bureau: snapshot.bureau,
    reportDate: snapshot.report_date,
    dataSource: snapshot.data_source,
    score: snapshot.score,
    utilization,
    totals: {
      accountCount: accounts.length,
      activeAccountCount: activeAccounts.length,
      closedAccountCount: closedAccounts.length,
      creditCardCount: creditCards.length,
      loanCount: loans.length,
      enquiryCount: enquiries.length,
      unrecognizedEnquiryCount,
      overdueAccountCount,
      totalKnownBalancePaise,
      totalKnownBalance: paiseToRupees(totalKnownBalancePaise),
      totalOverduePaise,
      totalOverdue: paiseToRupees(totalOverduePaise),
      isBalancePartial: accountsMissingBalance > 0,
      accountsWithBalance,
      accountsMissingBalance,
    },
    completeness: {
      percent: completenessPercent,
      label:
        completenessPercent >= 85
          ? 'High completeness'
          : completenessPercent >= 60
            ? 'Moderate completeness'
            : 'Partial data',
      missingFields,
      note: 'Missing information lowers analysis completeness and is NEVER treated as a negative credit score factor.',
    },
    bureauExplanation:
      'Bureau scoring models (CIBIL, Experian, Equifax, CRIF High Mark) are proprietary and can show different scores because lender coverage, reporting cycles, and formulas differ.',
  };
}

/**
 * Check a repayment history string (e.g. "000,030,000" or "000/060/STD/SMA")
 * for non-zero DPD or delinquency codes.
 */
export function hasDelinquencyMarker(paymentHistory = '') {
  if (!paymentHistory || typeof paymentHistory !== 'string') return false;
  const tokens = paymentHistory
    .toUpperCase()
    .split(/[\s,;|/-]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  for (const token of tokens) {
    if (['SMA', 'SUB', 'DBT', 'LSS', 'WRT', 'OVD', 'DPD'].includes(token)) return true;
    if (/^\d{2,3}$/.test(token) && Number(token) > 0) return true;
  }
  return false;
}

export function extractDelinquencyTokens(paymentHistory = '') {
  if (!paymentHistory || typeof paymentHistory !== 'string') return [];
  return paymentHistory
    .toUpperCase()
    .split(/[\s,;|/-]+/)
    .map((t) => t.trim())
    .filter(
      (token) =>
        ['SMA', 'SUB', 'DBT', 'LSS', 'WRT', 'OVD', 'DPD'].includes(token) ||
        (/^\d{2,3}$/.test(token) && Number(token) > 0)
    );
}

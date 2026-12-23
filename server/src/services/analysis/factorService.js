import { formatINR } from '../../utils/money.js';
import { calculateUtilization } from './utilizationService.js';
import { extractDelinquencyTokens, hasDelinquencyMarker } from './profileAnalysisService.js';

/**
 * Produces the 8 required credit profile factor breakdowns.
 * For each factor, clearly distinguishes:
 * - established: what the supplied data directly shows
 * - inferred: what CreditTrail's transparent rules infer
 * - unknown: what remains unknown or unverified
 */
export function buildProfileFactors(snapshot, accounts = [], enquiries = [], thresholdPercent = 30) {
  if (!snapshot) {
    return [];
  }

  const utilization = calculateUtilization(accounts, thresholdPercent);
  const activeAccounts = accounts.filter((a) => a.account_status !== 'closed');
  const cards = accounts.filter((a) => a.account_type === 'credit_card');
  const loans = accounts.filter((a) => a.account_type !== 'credit_card');

  const overdueAccounts = accounts.filter(
    (a) =>
      a.account_status === 'overdue' ||
      (Number.isSafeInteger(a.overdue_amount_paise) && a.overdue_amount_paise > 0) ||
      hasDelinquencyMarker(a.payment_history)
  );

  const missingHistoryCount = accounts.filter((a) => !a.payment_history).length;
  const knownBalances = accounts.filter(
    (a) => a.account_status !== 'closed' && Number.isSafeInteger(a.outstanding_balance_paise)
  );
  const totalKnownBalancePaise = knownBalances.reduce(
    (sum, a) => sum + a.outstanding_balance_paise,
    0
  );
  const missingBalanceCount = accounts.filter(
    (a) => a.account_status !== 'closed' && !Number.isSafeInteger(a.outstanding_balance_paise)
  ).length;

  const accountsWithOpenedDate = accounts.filter((a) => Boolean(a.opened_date));
  const oldestDate = accountsWithOpenedDate
    .map((a) => a.opened_date)
    .sort()[0] || null;

  const discrepancyCount = accounts.filter(
    (a) =>
      a.user_marked_not_mine ||
      a.ownership_status === 'not_mine' ||
      (a.user_marked_closed && a.account_status !== 'closed')
  ).length;

  const unrecognizedEnquiries = enquiries.filter((e) => e.recognition_status === 'unrecognized');

  const distinctTypes = Array.from(new Set(accounts.map((a) => a.account_type)));

  return [
    {
      key: 'payment_history',
      title: 'Payment history',
      status: overdueAccounts.length > 0 ? 'attention' : missingHistoryCount > 0 ? 'partial' : 'clear',
      established:
        accounts.length === 0
          ? 'No credit accounts were entered in this snapshot.'
          : `${accounts.length - missingHistoryCount} of ${accounts.length} accounts include repayment-history notes; ${overdueAccounts.length} show overdue status or late-payment markers.`,
      inferred:
        overdueAccounts.length > 0
          ? 'Reported overdue or late markers (e.g. DPD > 0) are among the highest-priority review items.'
          : missingHistoryCount === accounts.length
            ? 'Insufficient payment-history detail to assess past repayment streaks.'
            : 'No overdue markers appear in the supplied records.',
      unknown:
        missingHistoryCount > 0
          ? `${missingHistoryCount} account(s) lack detailed DPD history; actual lender billing ledgers are not connected.`
          : 'Whether any lender has unposted payments or upcoming late marks after the report date.',
    },
    {
      key: 'credit_utilization',
      title: 'Credit utilization',
      status:
        utilization.isOverLimit ||
        (utilization.aggregateUtilizationPercent !== null &&
          utilization.aggregateUtilizationPercent > thresholdPercent)
          ? 'attention'
          : utilization.isPartial
            ? 'partial'
            : 'clear',
      established:
        utilization.includedCardCount === 0
          ? 'No active credit cards with both a valid positive limit and balance were supplied.'
          : `Known-limit aggregate utilization is ${utilization.aggregateUtilizationPercent}% (${formatINR(utilization.knownBalancePaise)} / ${formatINR(utilization.knownLimitPaise)})${utilization.isPartial ? ' — PARTIAL calculation' : ''}.`,
      inferred:
        utilization.isOverLimit
          ? 'At least one card or aggregate balance exceeds 100% of limit (over-limit condition).'
          : utilization.aggregateUtilizationPercent !== null &&
              utilization.aggregateUtilizationPercent > thresholdPercent
            ? `Above the ${thresholdPercent}% educational guideline. Reducing balance may help lower revolving utilization (not a guaranteed score outcome).`
            : utilization.aggregateUtilizationPercent !== null
              ? `Within the ${thresholdPercent}% educational guideline for supplied known-limit cards.`
              : 'Cannot compute revolving utilization without positive card credit limits.',
      unknown:
        utilization.excludedCardCount > 0
          ? `${utilization.excludedCardCount} active card(s) excluded due to missing/invalid limit or balance.`
          : 'Mid-cycle statement balances vs. reporting-date snapshots used by each bureau.',
    },
    {
      key: 'credit_enquiries',
      title: 'Credit enquiries',
      status:
        unrecognizedEnquiries.length > 0 || enquiries.length >= 3
          ? 'attention'
          : enquiries.length > 0
            ? 'watch'
            : 'clear',
      established: `${enquiries.length} enquiry record(s) supplied; ${unrecognizedEnquiries.length} marked unrecognized by the user.`,
      inferred:
        unrecognizedEnquiries.length > 0
          ? 'Unrecognized enquiries warrant direct verification with the lender/bureau (do not assume fraud without confirmation).'
          : enquiries.length >= 3
            ? 'Multiple recent credit applications may be reviewed cautiously by lenders; exact thresholds vary by lender.'
            : 'No unusual enquiry volume flagged by rule checks.',
      unknown:
        'Whether each enquiry was a hard inquiry or soft check, and whether older enquiries beyond what you entered exist on the full bureau report.',
    },
    {
      key: 'credit_history',
      title: 'Credit history',
      status: accounts.length === 0 ? 'partial' : oldestDate ? 'clear' : 'partial',
      established:
        accounts.length === 0
          ? 'No account history supplied (similar to NA/NH — Not Applicable / No History).'
          : oldestDate
            ? `Oldest supplied account opened date is ${oldestDate}.`
            : 'Account open dates were not supplied for the entered accounts.',
      inferred:
        accounts.length === 0
          ? 'Having no credit history is not automatically a bad score; it simply means limited scoring data.'
          : 'Maintaining older accounts in good standing generally preserves history length, though individual bureau weights are proprietary.',
      unknown: oldestDate
        ? 'Closed accounts older than what you entered and average age of all bureau trade lines.'
        : 'Actual vintage/age of accounts on the bureau report.',
    },
    {
      key: 'credit_mix',
      title: 'Credit mix',
      status: 'info',
      established:
        distinctTypes.length === 0
          ? 'No active or historical account types supplied.'
          : `Supplied account types: ${cards.length} credit card(s), ${loans.length} loan account(s) (${distinctTypes.map((t) => t.replaceAll('_', ' ')).join(', ')}).`,
      inferred:
        distinctTypes.length <= 1 && accounts.length > 0
          ? 'Profile relies on a single credit category. Never borrow solely to alter credit mix.'
          : 'Multiple credit categories appear in the supplied report snapshot.',
      unknown:
        'How a specific lender or bureau weights secured vs. unsecured mix for your target loan product.',
    },
    {
      key: 'outstanding_balances',
      title: 'Outstanding balances',
      status: missingBalanceCount > 0 ? 'partial' : 'info',
      established: `Total known balance across active accounts is ${formatINR(totalKnownBalancePaise)}${missingBalanceCount > 0 ? ` (partial — ${missingBalanceCount} missing)` : ''}.`,
      inferred:
        totalKnownBalancePaise > 0
          ? 'High balances affect both card utilization and lender debt-to-income assessment.'
          : 'No outstanding balances reported on active supplied accounts.',
      unknown:
        'User monthly income, existing unrecorded EMIs, and interest accruing since the report date.',
    },
    {
      key: 'delinquencies',
      title: 'Delinquencies',
      status: overdueAccounts.length > 0 ? 'critical' : missingHistoryCount > 0 ? 'partial' : 'clear',
      established:
        overdueAccounts.length === 0
          ? 'No overdue, settled, written-off, or non-zero DPD markers supplied.'
          : `${overdueAccounts.length} account(s) show delinquency indicators: ${overdueAccounts
              .map((a) => {
                const markers = extractDelinquencyTokens(a.payment_history);
                const detail = markers.length ? ` (${markers.join(', ')})` : '';
                return `${a.lender_name}${detail}`;
              })
              .join('; ')}.`,
      inferred:
        overdueAccounts.length > 0
          ? 'Resolving active overdues is prioritized above utilization optimization. Historical late marks do not disappear immediately after payment.'
          : 'No active delinquency rule triggered from supplied data.',
      unknown:
        'Exact days-past-due counts at the lender as of today, and historical DPD beyond supplied strings.',
    },
    {
      key: 'report_accuracy',
      title: 'Report accuracy & discrepancies',
      status: discrepancyCount > 0 || unrecognizedEnquiries.length > 0 ? 'attention' : 'clear',
      established: `${discrepancyCount} account discrepancy flag(s) and ${unrecognizedEnquiries.length} unrecognized enquiry flag(s) entered by the user.`,
      inferred:
        discrepancyCount > 0
          ? 'These are potential discrepancies requiring verification against lender records/NOCs before or during dispute filing.'
          : 'No user-flagged discrepancies in the current snapshot.',
      unknown:
        'Whether unflagged entries match actual lender records (CreditTrail relies on user-supplied entries, not a live bureau feed).',
    },
  ];
}

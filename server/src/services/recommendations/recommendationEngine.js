import { formatINR } from '../../utils/money.js';
import { calculateUtilization } from '../analysis/utilizationService.js';
import { extractDelinquencyTokens, hasDelinquencyMarker } from '../analysis/profileAnalysisService.js';
import { estimateNextRecheckDate } from '../verification/reportingCycleService.js';
import { PRIORITY_BANDS, compareCases, scorePriority } from './prioritizationService.js';

/**
 * Deterministic, rule-based recommendation engine.
 * NO LLM is used to generate financial recommendations.
 *
 * Implements all 9 specified rules:
 * R1 - Overdue / delinquency account
 * R2 - High credit utilization (exceeds configurable educational threshold)
 * R3 - Unrecognized enquiry
 * R4 - Potential account discrepancy ("not mine")
 * R5 - Potential duplicate account
 * R6 - Closed account still showing active
 * R7 - No credit history (NA/NH educational guidance)
 * R8 - Multiple recent enquiries
 * R9 - Missing information (data completeness warning)
 */
export function generateRecommendations({
  snapshot,
  accounts = [],
  enquiries = [],
  thresholdPercent = 30,
}) {
  if (!snapshot) return [];

  const recs = [];
  const dataSource = snapshot.data_source || 'manual';
  const recheck = estimateNextRecheckDate(snapshot.report_date);

  const pushRec = (rec) => {
    const priority_score = scorePriority({
      priorityRank: rec.priority_rank,
      severity: rec.severity,
      urgency: rec.urgency,
      confidence: rec.confidence,
    });
    recs.push({
      ...rec,
      priority_score,
      data_source: dataSource,
      source_snapshot_id: snapshot.id,
      suggested_recheck_date: rec.suggested_recheck_date ?? recheck.suggestedRecheckDate,
      recheck_basis: rec.recheck_basis ?? recheck.basis,
    });
  };

  // Rule 7: No credit history
  if (accounts.length === 0) {
    pushRec({
      rule_code: 'R7_NO_HISTORY',
      dedupe_key: 'R7_NO_HISTORY',
      category: 'credit_history',
      title: 'No credit account history supplied (NA / NH context)',
      severity: 'info',
      priority_rank: PRIORITY_BANDS.HISTORY_EDUCATION.rank,
      confidence: 'high',
      urgency: 'low',
      linked_account_ref: '',
      linked_lender_name: '',
      description:
        'This snapshot contains no reported credit accounts. On Indian credit reports, limited or absent history is typically shown as NA/NH (Not Applicable / No History).',
      why_it_matters:
        'Having no credit history is not automatically a bad score — it simply means lenders have less historical repayment data to assess.',
      recommended_action:
        'Verify whether this matches your real financial footprint. If you have active cards or loans that are missing here, add them to the snapshot. Never feel pressured to borrow purely to build a score.',
      limitations:
        'Based solely on the empty snapshot entered. Does not confirm whether a bureau holds older records.',
      evidence: [
        {
          field_name: 'account_count',
          previous_value: null,
          current_value: '0',
          explanation: `No credit accounts were entered for ${snapshot.bureau} report dated ${snapshot.report_date}.`,
        },
      ],
    });
    return recs.sort(compareCases);
  }

  // Rule 1: Overdue / delinquency account
  for (const acc of accounts) {
    const overduePaise = Number.isSafeInteger(acc.overdue_amount_paise) ? acc.overdue_amount_paise : 0;
    const markers = extractDelinquencyTokens(acc.payment_history);
    const isOverdue =
      acc.account_status === 'overdue' ||
      overduePaise > 0 ||
      hasDelinquencyMarker(acc.payment_history);

    if (isOverdue) {
      const refKey = acc.external_reference || slug(acc.lender_name);
      const amountLabel = overduePaise > 0 ? formatINR(overduePaise) : 'amount not specified';
      pushRec({
        rule_code: 'R1_OVERDUE',
        dedupe_key: `R1_OVERDUE:${refKey}`,
        category: 'delinquencies',
        title: `Overdue or late-payment indicator on ${acc.lender_name}`,
        severity: acc.account_status === 'overdue' || overduePaise > 0 ? 'critical' : 'high',
        priority_rank: PRIORITY_BANDS.OVERDUE_DELINQUENCY.rank,
        confidence: overduePaise > 0 || acc.account_status === 'overdue' ? 'high' : 'medium',
        urgency: 'immediate',
        linked_account_ref: acc.external_reference || '',
        linked_lender_name: acc.lender_name,
        description: `The supplied ${snapshot.bureau} report indicates an overdue/delinquent condition for ${acc.lender_name} (reported overdue: ${amountLabel}${markers.length ? `, history markers: ${markers.join(', ')}` : ''}).`,
        why_it_matters:
          'Active overdue amounts and recent late-payment markers are generally treated very seriously by lenders and take consistent on-time repayment to recover from.',
        recommended_action:
          'Check your official lender statement first to confirm the exact overdue amount. If accurate, clear the overdue obligation promptly and save the payment receipt. Paying now stops further delinquency, but does not automatically erase historical late-payment entries.',
        limitations:
          'Historical late-payment markers may remain visible on credit reports for years depending on bureau policy and accuracy. If the mark is factually incorrect, consider filing a dispute with proof.',
        evidence: [
          {
            field_name: 'account_status',
            previous_value: null,
            current_value: acc.account_status,
            explanation: `Account status reported as "${acc.account_status}".`,
          },
          ...(overduePaise > 0
            ? [
                {
                  field_name: 'overdue_amount',
                  previous_value: null,
                  current_value: amountLabel,
                  explanation: `Reported overdue amount: ${amountLabel}.`,
                },
              ]
            : []),
          ...(markers.length > 0
            ? [
                {
                  field_name: 'payment_history',
                  previous_value: null,
                  current_value: markers.join(', '),
                  explanation: `Repayment history contains delinquency marker(s): ${markers.join(', ')}.`,
                },
              ]
            : []),
        ],
      });
    }
  }

  // Rule 4: Potential account discrepancy ("not mine")
  for (const acc of accounts) {
    if (acc.user_marked_not_mine || acc.ownership_status === 'not_mine') {
      const refKey = acc.external_reference || slug(acc.lender_name);
      pushRec({
        rule_code: 'R4_NOT_MINE',
        dedupe_key: `R4_NOT_MINE:${refKey}`,
        category: 'report_accuracy',
        title: `Verify unrecognized account: ${acc.lender_name}`,
        severity: 'high',
        priority_rank: PRIORITY_BANDS.IDENTITY_OWNERSHIP.rank,
        confidence: 'medium',
        urgency: 'immediate',
        linked_account_ref: acc.external_reference || '',
        linked_lender_name: acc.lender_name,
        description: `You flagged ${acc.lender_name} as potentially not belonging to you. CreditTrail treats this as a potential discrepancy — not a confirmed error or fraud.`,
        why_it_matters:
          'An unfamiliar account could reflect a reporting mismatch, a co-signed/joint facility, or unauthorized use affecting your credit profile.',
        recommended_action:
          'Double-check whether this is a lender trade name, co-applicant loan, or BNPL partner. If you still do not recognize it, contact the lender in writing and file a dispute with the bureau while keeping the reference number.',
        limitations:
          'CreditTrail cannot verify ownership against bank/bureau identity systems and does not provide legal advice.',
        evidence: [
          {
            field_name: 'ownership_status',
            previous_value: null,
            current_value: acc.ownership_status,
            explanation: `Marked as "${acc.ownership_status}" / not recognized by user.`,
          },
        ],
      });
    }
  }

  // Rule 3: Unrecognized enquiries
  for (const enq of enquiries) {
    if (enq.recognition_status === 'unrecognized') {
      const refKey = `${slug(enq.lender_name || 'unknown')}:${enq.enquiry_date}`;
      pushRec({
        rule_code: 'R3_UNRECOGNIZED_ENQUIRY',
        dedupe_key: `R3_UNRECOGNIZED_ENQUIRY:${refKey}`,
        category: 'credit_enquiries',
        title: `Verify unrecognized enquiry from ${enq.lender_name || 'unnamed lender'}`,
        severity: 'high',
        priority_rank: PRIORITY_BANDS.IDENTITY_OWNERSHIP.rank,
        confidence: 'medium',
        urgency: 'soon',
        linked_account_ref: '',
        linked_lender_name: enq.lender_name || 'Unknown lender',
        description: `An enquiry dated ${enq.enquiry_date} (${enq.enquiry_type.replaceAll('_', ' ')}) was marked as unrecognized. This is flagged for verification — it is not labeled fraudulent without confirmation.`,
        why_it_matters:
          'Enquiries usually happen when someone applies for credit. Checking unfamiliar enquiries helps rule out accidental submissions or unauthorized applications.',
        recommended_action:
          'Confirm whether you visited a loan marketplace, dealer, or credit-card kiosk around that date. If unrecognized, raise an enquiry verification request with the lender and bureau.',
        limitations:
          'Many digital apps check offers through partner NBFCs whose legal names differ from the app brand.',
        evidence: [
          {
            field_name: 'enquiry',
            previous_value: null,
            current_value: `${enq.lender_name || 'Unnamed'} (${enq.enquiry_date})`,
            explanation: `Enquiry marked "${enq.recognition_status}" by user.`,
          },
        ],
      });
    }
  }

  // Rule 6: Closed account still showing active
  for (const acc of accounts) {
    if (acc.user_marked_closed && acc.account_status !== 'closed') {
      const refKey = acc.external_reference || slug(acc.lender_name);
      pushRec({
        rule_code: 'R6_CLOSED_STILL_ACTIVE',
        dedupe_key: `R6_CLOSED_STILL_ACTIVE:${refKey}`,
        category: 'report_accuracy',
        title: `Closed account still showing "${acc.account_status}": ${acc.lender_name}`,
        severity: 'high',
        priority_rank: PRIORITY_BANDS.REPORT_INACCURACY.rank,
        confidence: 'medium',
        urgency: 'soon',
        linked_account_ref: acc.external_reference || '',
        linked_lender_name: acc.lender_name,
        description: `You indicated ${acc.lender_name} was closed, but the ${snapshot.bureau} report dated ${snapshot.report_date} still shows status "${acc.account_status}" (balance: ${formatINR(acc.outstanding_balance_paise)}).`,
        why_it_matters:
          'An account that stays open in bureau records can distort open-account counts or ongoing credit exposure checks during a future home-loan review.',
        recommended_action:
          'Locate your official No Objection Certificate (NOC) or closure confirmation email. Ask the lender to confirm reporting of the closure and raise a dispute with the bureau if the status remains unchanged.',
        limitations:
          'Lender closure reporting takes time to propagate to bureaus. Treat this as a potential discrepancy until confirmed with your closure document.',
        evidence: [
          {
            field_name: 'account_status',
            previous_value: 'user_reported_closed',
            current_value: acc.account_status,
            explanation: `User flagged account as closed, but supplied snapshot shows "${acc.account_status}".`,
          },
        ],
      });
    }
  }

  // Rule 5: Potential duplicate account
  const seenMap = new Map();
  for (const acc of accounts) {
    const normalizedRef = (acc.external_reference || '').trim().toUpperCase();
    const signature = normalizedRef
      ? `REF:${normalizedRef}`
      : `SIG:${slug(acc.lender_name)}|${acc.account_type}|${acc.outstanding_balance_paise ?? 'NA'}|${acc.opened_date || 'NA'}`;

    if (seenMap.has(signature)) {
      const first = seenMap.get(signature);
      pushRec({
        rule_code: 'R5_DUPLICATE_ACCOUNT',
        dedupe_key: `R5_DUPLICATE_ACCOUNT:${signature}`,
        category: 'report_accuracy',
        title: `Potential duplicate entry for ${acc.lender_name}`,
        severity: 'medium',
        priority_rank: PRIORITY_BANDS.REPORT_INACCURACY.rank,
        confidence: normalizedRef ? 'high' : 'low',
        urgency: 'soon',
        linked_account_ref: acc.external_reference || '',
        linked_lender_name: acc.lender_name,
        description: `Two supplied account entries share matching details (${normalizedRef ? `reference ${normalizedRef}` : 'same lender, type, balance and open date'}). Do not delete either entry automatically — verify manually first.`,
        why_it_matters:
          'Duplicate entries can double-count outstanding balances or obligations in a credit review.',
        recommended_action:
          'Compare account numbers, open dates, and limits on your original bureau PDF. If truly duplicated, dispute the duplicate entry with the bureau citing both entry references.',
        limitations:
          'Matching heuristic only — multiple separate loans with the same lender and identical terms can legitimately look similar.',
        evidence: [
          {
            field_name: 'duplicate_match',
            previous_value: `${first.lender_name} (${first.external_reference || 'no ref'})`,
            current_value: `${acc.lender_name} (${acc.external_reference || 'no ref'})`,
            explanation: normalizedRef
              ? `Matching external reference: ${normalizedRef}.`
              : 'Matching lender name, account type, balance, and opened date.',
          },
        ],
      });
    } else {
      seenMap.set(signature, acc);
    }
  }

  // Rule 2: High credit utilization (per-card)
  const util = calculateUtilization(accounts, thresholdPercent);
  for (const card of util.cards) {
    if (!card.includedInAggregate) continue;
    if (card.aboveThreshold) {
      const refKey = card.externalReference || slug(card.lenderName);
      pushRec({
        rule_code: 'R2_HIGH_UTILIZATION',
        dedupe_key: `R2_HIGH_UTILIZATION:${refKey}`,
        category: 'credit_utilization',
        title: card.isOverLimit
          ? `Over-limit utilization (${card.utilizationPercent}%) on ${card.lenderName}`
          : `High credit utilization (${card.utilizationPercent}%) on ${card.lenderName}`,
        severity: card.isOverLimit || card.utilizationPercent >= 75 ? 'high' : 'medium',
        priority_rank: PRIORITY_BANDS.HIGH_UTILIZATION.rank,
        confidence: 'high',
        urgency: card.isOverLimit ? 'immediate' : 'soon',
        linked_account_ref: card.externalReference || '',
        linked_lender_name: card.lenderName,
        description: `${card.lenderName} shows ${formatINR(card.outstandingBalancePaise)} used out of a ${formatINR(card.creditLimitPaise)} limit (${card.utilizationPercent}%). Reducing the balance by ${formatINR(card.reductionToTargetPaise)} would bring this card to the ${thresholdPercent}% educational guideline.`,
        why_it_matters:
          'High revolving balance-to-limit ratios indicate greater short-term reliance on credit limits. Note: the 30% figure is an educational guideline, not an official universal CIBIL cutoff.',
        recommended_action: `Plan a repayment of at least ${formatINR(card.reductionToTargetPaise)} (or pay down more as budget permits) before the lender's next reporting cycle, then verify with a newer report snapshot. Paying only the minimum due is not equivalent to clearing the balance.`,
        limitations:
          'Lower reported utilization does not guarantee a specific credit score increase; scoring formulas are proprietary and consider your entire profile.',
        evidence: [
          {
            field_name: 'utilization_percent',
            previous_value: null,
            current_value: `${card.utilizationPercent}%`,
            explanation: `${formatINR(card.outstandingBalancePaise)} ÷ ${formatINR(card.creditLimitPaise)} × 100 = ${card.utilizationPercent}%. Target educational guideline: ${thresholdPercent}%.`,
          },
          {
            field_name: 'reduction_needed',
            previous_value: null,
            current_value: formatINR(card.reductionToTargetPaise),
            explanation: `Approximate balance reduction needed to reach ${thresholdPercent}%: ${formatINR(card.reductionToTargetPaise)}.`,
          },
        ],
      });
    }
  }

  // Rule 8: Multiple recent enquiries (3+ supplied enquiries)
  if (enquiries.length >= 3) {
    const dates = enquiries.map((e) => e.enquiry_date).sort();
    pushRec({
      rule_code: 'R8_MULTIPLE_ENQUIRIES',
      dedupe_key: 'R8_MULTIPLE_ENQUIRIES',
      category: 'credit_enquiries',
      title: `Review ${enquiries.length} recent credit enquiries`,
      severity: 'low',
      priority_rank: PRIORITY_BANDS.RECENT_ENQUIRIES.rank,
      confidence: 'medium',
      urgency: 'normal',
      linked_account_ref: '',
      linked_lender_name: '',
      description: `Your supplied snapshot lists ${enquiries.length} credit enquiries spanning ${dates[0]} to ${dates[dates.length - 1]}.`,
      why_it_matters:
        'Repeated credit applications in a short period can signal heightened credit-seeking behaviour to lenders reviewing a future loan application. There is no universal "harmful enquiry count."',
      recommended_action:
        'Pause unnecessary new card or loan applications before applying for major credit (such as a home loan), and verify that you recognize every listed enquiry.',
      limitations:
        'CreditTrail cannot distinguish soft checks from hard enquiries unless identified in your bureau report.',
      evidence: [
        {
          field_name: 'enquiry_count',
          previous_value: null,
          current_value: String(enquiries.length),
          explanation: `Enquiry dates: ${dates.join(', ')}.`,
        },
      ],
    });
  }

  // Rule 9: Missing information (completeness warning — NEVER a negative score factor)
  const missingDetails = [];
  for (const acc of accounts) {
    if (acc.account_type === 'credit_card' && acc.account_status !== 'closed') {
      if (!Number.isSafeInteger(acc.credit_limit_paise) || acc.credit_limit_paise <= 0) {
        missingDetails.push(`${acc.lender_name}: credit limit missing/invalid`);
      }
    }
    if (!Number.isSafeInteger(acc.outstanding_balance_paise)) {
      missingDetails.push(`${acc.lender_name}: outstanding balance missing`);
    }
  }
  if (missingDetails.length > 0) {
    pushRec({
      rule_code: 'R9_MISSING_DATA',
      dedupe_key: 'R9_MISSING_DATA',
      category: 'data_completeness',
      title: 'Some calculations are partial due to missing fields',
      severity: 'info',
      priority_rank: PRIORITY_BANDS.HISTORY_EDUCATION.rank,
      confidence: 'high',
      urgency: 'low',
      linked_account_ref: '',
      linked_lender_name: '',
      description: `Your snapshot is missing key figures for: ${missingDetails.join('; ')}. Missing fields are excluded rather than assumed to be zero.`,
      why_it_matters:
        'Complete data improves accuracy of utilization and balance summaries. Missing information is NOT treated as a negative credit factor.',
      recommended_action:
        'Review your credit report PDF and update the missing credit limits or balances in a new snapshot.',
      limitations: 'Completeness check only inspects fields supplied to CreditTrail.',
      evidence: [
        {
          field_name: 'missing_fields',
          previous_value: null,
          current_value: String(missingDetails.length),
          explanation: missingDetails.join('; '),
        },
      ],
    });
  }

  return recs.sort(compareCases);
}

function slug(value = '') {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

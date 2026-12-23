import { computeUtilizationPercent, formatINR, paiseToRupees } from '../../utils/money.js';
import { hasDelinquencyMarker } from '../analysis/profileAnalysisService.js';

/**
 * Snapshot comparison & verification engine ("Proof, not checkboxes").
 *
 * Compares an older report snapshot against a newer report snapshot:
 * 1. Matches accounts by exact external_reference (case-insensitive) when available.
 * 2. When external_reference is missing on either side, checks cautious
 *    (lender_name + account_type) matching and marks multi-match or heuristic
 *    matches as `ambiguous: true` requiring manual confirmation.
 * 3. Compares balances, utilization, account status, overdue amounts, and
 *    payment history markers.
 * 4. Evaluates each linked case without EVER inventing a score improvement.
 */
export function compareSnapshots({
  previousSnapshot,
  previousAccounts = [],
  previousEnquiries = [],
  newerSnapshot,
  newerAccounts = [],
  newerEnquiries = [],
  existingCases = [],
  thresholdPercent = 30,
}) {
  if (!previousSnapshot || !newerSnapshot) {
    throw new Error('Both previous and newer snapshots are required for comparison.');
  }

  const sameBureau = previousSnapshot.bureau === newerSnapshot.bureau;
  const bureauWarning = sameBureau
    ? null
    : `Comparing reports from different bureaus (${previousSnapshot.bureau} vs ${newerSnapshot.bureau}). Bureau scoring models and lender reporting cycles differ, so interpret cross-bureau differences cautiously.`;

  const scoreDelta =
    previousSnapshot.score !== null &&
    previousSnapshot.score !== undefined &&
    newerSnapshot.score !== null &&
    newerSnapshot.score !== undefined
      ? newerSnapshot.score - previousSnapshot.score
      : null;

  const accountMatches = matchAccounts(previousAccounts, newerAccounts);

  const accountDiffs = accountMatches.map((match) => {
    const prev = match.previous;
    const next = match.newer;

    if (prev && !next) {
      return {
        matchType: match.matchType,
        ambiguous: match.ambiguous,
        changeType: 'removed_in_newer',
        lenderName: prev.lender_name,
        externalReference: prev.external_reference || '',
        accountType: prev.account_type,
        previousBalancePaise: prev.outstanding_balance_paise,
        newerBalancePaise: null,
        balanceDeltaPaise: null,
        previousStatus: prev.account_status,
        newerStatus: null,
        previousOverduePaise: prev.overdue_amount_paise,
        newerOverduePaise: null,
        previousUtilization: computeUtilizationPercent(prev.outstanding_balance_paise, prev.credit_limit_paise),
        newerUtilization: null,
        summary: `${prev.lender_name} was present on ${previousSnapshot.report_date} but not listed in ${newerSnapshot.report_date}. Verify whether the account was omitted or closed.`,
      };
    }

    if (!prev && next) {
      return {
        matchType: match.matchType,
        ambiguous: match.ambiguous,
        changeType: 'added_in_newer',
        lenderName: next.lender_name,
        externalReference: next.external_reference || '',
        accountType: next.account_type,
        previousBalancePaise: null,
        newerBalancePaise: next.outstanding_balance_paise,
        balanceDeltaPaise: null,
        previousStatus: null,
        newerStatus: next.account_status,
        previousOverduePaise: null,
        newerOverduePaise: next.overdue_amount_paise,
        previousUtilization: null,
        newerUtilization: computeUtilizationPercent(next.outstanding_balance_paise, next.credit_limit_paise),
        summary: `${next.lender_name} appears as a newly supplied entry in ${newerSnapshot.report_date} (${next.account_status}, ${formatINR(next.outstanding_balance_paise)}).`,
      };
    }

    const prevBal = Number.isSafeInteger(prev.outstanding_balance_paise) ? prev.outstanding_balance_paise : null;
    const nextBal = Number.isSafeInteger(next.outstanding_balance_paise) ? next.outstanding_balance_paise : null;
    const balanceDeltaPaise = prevBal !== null && nextBal !== null ? nextBal - prevBal : null;

    const prevUtil =
      prev.account_type === 'credit_card'
        ? computeUtilizationPercent(prevBal, prev.credit_limit_paise)
        : null;
    const nextUtil =
      next.account_type === 'credit_card'
        ? computeUtilizationPercent(nextBal, next.credit_limit_paise)
        : null;

    const prevOverdue = Number.isSafeInteger(prev.overdue_amount_paise) ? prev.overdue_amount_paise : 0;
    const nextOverdue = Number.isSafeInteger(next.overdue_amount_paise) ? next.overdue_amount_paise : 0;

    const statusChanged = prev.account_status !== next.account_status;
    const balanceChanged = balanceDeltaPaise !== null && balanceDeltaPaise !== 0;
    const overdueChanged = prevOverdue !== nextOverdue;

    let changeType = 'unchanged';
    if (match.ambiguous) {
      changeType = 'ambiguous_match';
    } else if (statusChanged || balanceChanged || overdueChanged) {
      changeType = 'changed';
    }

    const notes = [];
    if (balanceChanged) {
      const dir = balanceDeltaPaise < 0 ? 'decreased' : 'increased';
      notes.push(
        `Balance ${dir} by ${formatINR(Math.abs(balanceDeltaPaise))} (${formatINR(prevBal)} → ${formatINR(nextBal)}).`
      );
    }
    if (prevUtil !== null && nextUtil !== null && prevUtil !== nextUtil) {
      notes.push(`Utilization changed from ${prevUtil}% to ${nextUtil}%.`);
    }
    if (statusChanged) {
      notes.push(`Status changed from "${prev.account_status}" to "${next.account_status}".`);
    }
    if (overdueChanged) {
      notes.push(`Overdue amount changed from ${formatINR(prevOverdue)} to ${formatINR(nextOverdue)}.`);
    }
    if (match.ambiguous) {
      notes.push('Matched cautiously without a unique reference — please confirm these are the same account.');
    }

    return {
      matchType: match.matchType,
      ambiguous: match.ambiguous,
      changeType,
      lenderName: next.lender_name,
      externalReference: next.external_reference || prev.external_reference || '',
      accountType: next.account_type,
      previousBalancePaise: prevBal,
      previousBalance: paiseToRupees(prevBal),
      newerBalancePaise: nextBal,
      newerBalance: paiseToRupees(nextBal),
      balanceDeltaPaise,
      balanceDelta: paiseToRupees(balanceDeltaPaise),
      previousStatus: prev.account_status,
      newerStatus: next.account_status,
      previousOverduePaise: prev.overdue_amount_paise,
      newerOverduePaise: next.overdue_amount_paise,
      previousUtilization: prevUtil,
      newerUtilization: nextUtil,
      previousPaymentHistory: prev.payment_history || '',
      newerPaymentHistory: next.payment_history || '',
      summary: notes.length ? notes.join(' ') : 'No changes reported for the supplied fields.',
    };
  });

  // Evaluate cases against the newer snapshot
  const caseEvaluations = existingCases.map((c) =>
    evaluateCaseAgainstSnapshot({
      caseItem: c,
      previousSnapshot,
      newerSnapshot,
      previousAccounts,
      newerAccounts,
      previousEnquiries,
      newerEnquiries,
      accountMatches,
      thresholdPercent,
    })
  );

  // Enquiry delta
  const prevEnqSet = new Set(previousEnquiries.map(enquiryKey));
  const addedEnquiries = newerEnquiries.filter((e) => !prevEnqSet.has(enquiryKey(e)));

  return {
    previousSnapshot: {
      id: previousSnapshot.id,
      bureau: previousSnapshot.bureau,
      reportDate: previousSnapshot.report_date,
      score: previousSnapshot.score,
      dataSource: previousSnapshot.data_source,
    },
    newerSnapshot: {
      id: newerSnapshot.id,
      bureau: newerSnapshot.bureau,
      reportDate: newerSnapshot.report_date,
      score: newerSnapshot.score,
      dataSource: newerSnapshot.data_source,
    },
    sameBureau,
    bureauWarning,
    scoreDelta,
    scoreNote:
      scoreDelta !== null
        ? `Supplied score moved from ${previousSnapshot.score} to ${newerSnapshot.score} (${scoreDelta >= 0 ? '+' : ''}${scoreDelta}). CreditTrail does not attribute a score change solely to any single action because bureau scoring models are proprietary.`
        : 'Score comparison unavailable because one or both snapshots do not include a manually entered score.',
    accountDiffs,
    enquiryDiff: {
      previousCount: previousEnquiries.length,
      newerCount: newerEnquiries.length,
      newlyAddedCount: addedEnquiries.length,
      newlyAdded: addedEnquiries.map((e) => ({
        lenderName: e.lender_name,
        enquiryType: e.enquiry_type,
        enquiryDate: e.enquiry_date,
        recognitionStatus: e.recognition_status,
      })),
    },
    caseEvaluations,
    evidenceNote:
      'A newer manually entered report is evidence supplied by the user — not an independently authenticated live bureau feed.',
  };
}

function matchAccounts(prevList, nextList) {
  const matches = [];
  const usedNext = new Set();

  // Pass 1: exact external_reference match
  const nextByRef = new Map();
  for (const acc of nextList) {
    const ref = normalizeRef(acc.external_reference);
    if (!ref) continue;
    if (!nextByRef.has(ref)) nextByRef.set(ref, []);
    nextByRef.get(ref).push(acc);
  }

  for (const prev of prevList) {
    const ref = normalizeRef(prev.external_reference);
    if (ref && nextByRef.has(ref)) {
      const candidates = nextByRef.get(ref).filter((a) => !usedNext.has(a.id ?? a));
      if (candidates.length === 1) {
        const chosen = candidates[0];
        usedNext.add(chosen.id ?? chosen);
        matches.push({ previous: prev, newer: chosen, matchType: 'reference', ambiguous: false });
        continue;
      }
      if (candidates.length > 1) {
        const chosen = candidates[0];
        usedNext.add(chosen.id ?? chosen);
        matches.push({ previous: prev, newer: chosen, matchType: 'reference_multiple', ambiguous: true });
        continue;
      }
    }

    // Pass 2: cautious fallback by lender_name + account_type
    const sig = normalizeSig(prev.lender_name, prev.account_type);
    const sigCandidates = nextList.filter(
      (a) => !usedNext.has(a.id ?? a) && normalizeSig(a.lender_name, a.account_type) === sig
    );
    if (sigCandidates.length >= 1) {
      const chosen = sigCandidates[0];
      usedNext.add(chosen.id ?? chosen);
      matches.push({
        previous: prev,
        newer: chosen,
        matchType: sigCandidates.length > 1 ? 'heuristic_multiple' : 'heuristic_lender_type',
        ambiguous: true,
      });
    } else {
      matches.push({ previous: prev, newer: null, matchType: 'unmatched_previous', ambiguous: false });
    }
  }

  for (const next of nextList) {
    if (!usedNext.has(next.id ?? next)) {
      matches.push({ previous: null, newer: next, matchType: 'unmatched_newer', ambiguous: false });
    }
  }

  return matches;
}

function evaluateCaseAgainstSnapshot({
  caseItem,
  previousSnapshot,
  newerSnapshot,
  newerAccounts,
  newerEnquiries,
  accountMatches,
  thresholdPercent,
}) {
  const baseMeta = {
    caseId: caseItem.id,
    title: caseItem.title,
    ruleCode: caseItem.rule_code,
    previousStatus: caseItem.status,
  };

  // Helper to locate matching newer account
  const findNewerMatch = () => {
    const ref = normalizeRef(caseItem.linked_account_ref);
    if (ref) {
      const exact = accountMatches.find(
        (m) =>
          (normalizeRef(m.newer?.external_reference) === ref ||
            normalizeRef(m.previous?.external_reference) === ref) &&
          m.newer
      );
      if (exact) return { account: exact.newer, previous: exact.previous, ambiguous: exact.ambiguous };
    }
    const targetLender = String(caseItem.linked_lender_name || '').trim().toLowerCase();
    if (targetLender) {
      const fallback = accountMatches.find(
        (m) => m.newer && m.newer.lender_name.trim().toLowerCase() === targetLender
      );
      if (fallback) return { account: fallback.newer, previous: fallback.previous, ambiguous: true };
    }
    return null;
  };

  // R2: High Credit Utilization
  if (caseItem.rule_code === 'R2_HIGH_UTILIZATION') {
    const match = findNewerMatch();
    if (!match || !match.account) {
      return {
        ...baseMeta,
        verificationStatus: 'needs_manual_review',
        evidenceSummary: `Could not locate a matching card for ${caseItem.linked_lender_name} in the ${newerSnapshot.bureau} report dated ${newerSnapshot.report_date}.`,
        details: { matched: false },
      };
    }
    if (match.ambiguous) {
      return {
        ...baseMeta,
        verificationStatus: 'needs_manual_review',
        evidenceSummary: `Matched ${match.account.lender_name} cautiously without a unique reference. Please confirm manually before closing this case.`,
        details: { ambiguous: true },
      };
    }
    const prevUtil = match.previous
      ? computeUtilizationPercent(match.previous.outstanding_balance_paise, match.previous.credit_limit_paise)
      : null;
    const nextUtil = computeUtilizationPercent(
      match.account.outstanding_balance_paise,
      match.account.credit_limit_paise
    );
    if (nextUtil === null) {
      return {
        ...baseMeta,
        verificationStatus: 'needs_manual_review',
        evidenceSummary: `Credit limit or balance is missing for ${match.account.lender_name} in the newer report (${newerSnapshot.report_date}). Cannot verify utilization change.`,
        details: { missingLimitOrBalance: true },
      };
    }
    if (nextUtil <= thresholdPercent) {
      return {
        ...baseMeta,
        verificationStatus: 'confirmed',
        evidenceSummary: `Confirmed in ${newerSnapshot.bureau} report dated ${newerSnapshot.report_date}: utilization for ${match.account.lender_name} moved${prevUtil !== null ? ` from ${prevUtil}%` : ''} to ${nextUtil}% (${formatINR(match.account.outstanding_balance_paise)} / ${formatINR(match.account.credit_limit_paise)}), within the ${thresholdPercent}% educational guideline. This does not prove a specific score gain.`,
        details: {
          previousBalancePaise: match.previous?.outstanding_balance_paise ?? null,
          newerBalancePaise: match.account.outstanding_balance_paise,
          previousUtilization: prevUtil,
          newerUtilization: nextUtil,
        },
      };
    }
    const reduced =
      prevUtil !== null && nextUtil < prevUtil
        ? ` Balance improved slightly (${prevUtil}% → ${nextUtil}%), though still above the ${thresholdPercent}% educational guideline.`
        : '';
    return {
      ...baseMeta,
      verificationStatus: 'unresolved',
      evidenceSummary: `Still present in ${newerSnapshot.bureau} report dated ${newerSnapshot.report_date}: ${match.account.lender_name} remains at ${nextUtil}% utilization.${reduced}`,
      details: {
        previousUtilization: prevUtil,
        newerUtilization: nextUtil,
      },
    };
  }

  // R1: Overdue / Delinquency
  if (caseItem.rule_code === 'R1_OVERDUE') {
    const match = findNewerMatch();
    if (!match || !match.account) {
      return {
        ...baseMeta,
        verificationStatus: 'needs_manual_review',
        evidenceSummary: `Could not locate ${caseItem.linked_lender_name} in the newer ${newerSnapshot.bureau} report (${newerSnapshot.report_date}).`,
        details: { matched: false },
      };
    }
    const nextOverdue = Number.isSafeInteger(match.account.overdue_amount_paise)
      ? match.account.overdue_amount_paise
      : 0;
    const stillOverdue =
      match.account.account_status === 'overdue' ||
      nextOverdue > 0 ||
      hasDelinquencyMarker(match.account.payment_history);

    if (match.account.account_status === 'active' && nextOverdue === 0 && !hasDelinquencyMarker(match.account.payment_history)) {
      return {
        ...baseMeta,
        verificationStatus: 'confirmed',
        evidenceSummary: `Confirmed in ${newerSnapshot.bureau} report dated ${newerSnapshot.report_date}: ${match.account.lender_name} now shows status "${match.account.account_status}" with ₹0 overdue and no delinquency marker in the supplied history.`,
        details: {
          previousStatus: match.previous?.account_status ?? null,
          newerStatus: match.account.account_status,
          newerOverduePaise: 0,
        },
      };
    }

    if (stillOverdue) {
      return {
        ...baseMeta,
        verificationStatus: 'unresolved',
        evidenceSummary: `Still present in ${newerSnapshot.bureau} report dated ${newerSnapshot.report_date}: ${match.account.lender_name} continues to report an overdue amount (${formatINR(nextOverdue)}) or delinquency marker (${match.account.payment_history || match.account.account_status}). Check with the lender or bureau if you already paid.`,
        details: {
          previousOverduePaise: match.previous?.overdue_amount_paise ?? null,
          newerOverduePaise: nextOverdue,
          newerPaymentHistory: match.account.payment_history,
        },
      };
    }

    return {
      ...baseMeta,
      verificationStatus: 'needs_manual_review',
      evidenceSummary: `Partial update seen for ${match.account.lender_name} in ${newerSnapshot.bureau} report dated ${newerSnapshot.report_date}. Review status "${match.account.account_status}" manually.`,
      details: { newerStatus: match.account.account_status },
    };
  }

  // R6: Closed account still showing active
  if (caseItem.rule_code === 'R6_CLOSED_STILL_ACTIVE') {
    const match = findNewerMatch();
    if (!match || !match.account) {
      return {
        ...baseMeta,
        verificationStatus: 'needs_manual_review',
        evidenceSummary: `${caseItem.linked_lender_name} does not appear in ${newerSnapshot.bureau} report dated ${newerSnapshot.report_date}. Verify manually whether it was closed or omitted.`,
        details: { matched: false },
      };
    }
    if (match.account.account_status === 'closed') {
      return {
        ...baseMeta,
        verificationStatus: 'confirmed',
        evidenceSummary: `Confirmed in ${newerSnapshot.bureau} report dated ${newerSnapshot.report_date}: ${match.account.lender_name} status changed from "${match.previous?.account_status ?? 'active'}" to "closed".`,
        details: {
          previousStatus: match.previous?.account_status ?? 'active',
          newerStatus: 'closed',
        },
      };
    }
    return {
      ...baseMeta,
      verificationStatus: 'unresolved',
      evidenceSummary: `Still present in ${newerSnapshot.bureau} report dated ${newerSnapshot.report_date}: ${match.account.lender_name} still reports status "${match.account.account_status}" instead of "closed". Continue tracking your lender/bureau dispute.`,
      details: {
        previousStatus: match.previous?.account_status ?? 'active',
        newerStatus: match.account.account_status,
      },
    };
  }

  // R4: Account not mine
  if (caseItem.rule_code === 'R4_NOT_MINE') {
    const match = findNewerMatch();
    if (!match || !match.account) {
      return {
        ...baseMeta,
        verificationStatus: 'confirmed',
        evidenceSummary: `Account ${caseItem.linked_lender_name} no longer appears in the newer ${newerSnapshot.bureau} report dated ${newerSnapshot.report_date}. Retain dispute records for your files.`,
        details: { removedInNewer: true },
      };
    }
    return {
      ...baseMeta,
      verificationStatus: 'unresolved',
      evidenceSummary: `Still present in ${newerSnapshot.bureau} report dated ${newerSnapshot.report_date}: ${match.account.lender_name} continues to appear in the supplied report.`,
      details: { stillPresent: true },
    };
  }

  // R3: Unrecognized enquiry
  if (caseItem.rule_code === 'R3_UNRECOGNIZED_ENQUIRY') {
    const stillThere = newerEnquiries.some(
      (e) =>
        e.recognition_status === 'unrecognized' &&
        e.lender_name.trim().toLowerCase() === String(caseItem.linked_lender_name || '').trim().toLowerCase()
    );
    if (!stillThere && newerEnquiries.length > 0) {
      return {
        ...baseMeta,
        verificationStatus: 'confirmed',
        evidenceSummary: `The unrecognized enquiry for ${caseItem.linked_lender_name} is no longer listed as unrecognized in ${newerSnapshot.bureau} report dated ${newerSnapshot.report_date}.`,
        details: { removedOrResolved: true },
      };
    }
    return {
      ...baseMeta,
      verificationStatus: 'awaiting_report',
      evidenceSummary: `Awaiting confirmation in a newer report covering the enquiry verification request (${newerSnapshot.bureau}, ${newerSnapshot.report_date}).`,
      details: { stillPresent: stillThere },
    };
  }

  // R5: Duplicate account
  if (caseItem.rule_code === 'R5_DUPLICATE_ACCOUNT') {
    const targetRef = normalizeRef(caseItem.linked_account_ref);
    const matchingCount = targetRef
      ? newerAccounts.filter((a) => normalizeRef(a.external_reference) === targetRef).length
      : newerAccounts.filter(
          (a) => a.lender_name.trim().toLowerCase() === String(caseItem.linked_lender_name || '').trim().toLowerCase()
        ).length;

    if (matchingCount <= 1) {
      return {
        ...baseMeta,
        verificationStatus: 'confirmed',
        evidenceSummary: `Only ${matchingCount} matching entry remains for ${caseItem.linked_lender_name} in ${newerSnapshot.bureau} report dated ${newerSnapshot.report_date}.`,
        details: { matchingCount },
      };
    }
    return {
      ...baseMeta,
      verificationStatus: 'unresolved',
      evidenceSummary: `${matchingCount} matching entries still appear for ${caseItem.linked_lender_name} in ${newerSnapshot.bureau} report dated ${newerSnapshot.report_date}.`,
      details: { matchingCount },
    };
  }

  // Default: R7/R8/R9 informational or ongoing cases
  return {
    ...baseMeta,
    verificationStatus: 'needs_manual_review',
    evidenceSummary: `Compared ${previousSnapshot.report_date} with ${newerSnapshot.report_date} (${newerSnapshot.bureau}). Review manually if further updates are expected.`,
    details: { generic: true },
  };
}

function normalizeRef(ref) {
  return String(ref || '').trim().toUpperCase();
}

function normalizeSig(lenderName, accountType) {
  return `${String(lenderName || '').trim().toLowerCase()}|${String(accountType || '').trim().toLowerCase()}`;
}

function enquiryKey(e) {
  return `${String(e.lender_name || '').trim().toLowerCase()}|${e.enquiry_type}|${e.enquiry_date}`;
}

import {
  computeReductionPaise,
  computeUtilizationPercent,
  paiseToRupees,
} from '../../utils/money.js';

/**
 * Deterministic, exact credit-utilization calculations.
 *
 * Rules enforced:
 * - Only credit cards with a known POSITIVE credit limit (> 0) and non-null
 *   outstanding balance are included in aggregate utilization.
 * - Accounts with missing or zero/invalid limits are explicitly excluded and
 *   NEVER silently treated as zero.
 * - Aggregate utilization is flagged `isPartial: true` whenever any credit card
 *   is excluded.
 * - Utilization > 100% is explicitly flagged `isOverLimit: true`.
 * - Target threshold (default 30%) is strictly labelled as an educational
 *   guideline, never as an official universal CIBIL cutoff.
 */
export function calculateUtilization(accounts = [], thresholdPercent = 30) {
  const threshold = Number.isFinite(Number(thresholdPercent))
    ? Math.max(1, Math.min(100, Number(thresholdPercent)))
    : 30;

  const creditCards = accounts.filter(
    (acc) => acc.account_type === 'credit_card' && acc.account_status !== 'closed'
  );

  const cards = [];
  const excludedCards = [];
  let knownBalancePaise = 0;
  let knownLimitPaise = 0;
  let overLimitCount = 0;

  for (const card of creditCards) {
    const limitPaise = card.credit_limit_paise;
    const balancePaise = card.outstanding_balance_paise;

    const hasValidLimit =
      Number.isSafeInteger(limitPaise) && limitPaise > 0;
    const hasValidBalance =
      Number.isSafeInteger(balancePaise) && balancePaise >= 0;

    if (!hasValidLimit || !hasValidBalance) {
      const reasons = [];
      if (limitPaise === null || limitPaise === undefined) reasons.push('missing credit limit');
      else if (limitPaise <= 0) reasons.push('zero or invalid credit limit');
      if (balancePaise === null || balancePaise === undefined) reasons.push('missing outstanding balance');

      excludedCards.push({
        id: card.id ?? null,
        externalReference: card.external_reference || '',
        lenderName: card.lender_name,
        creditLimitPaise: limitPaise ?? null,
        outstandingBalancePaise: balancePaise ?? null,
        exclusionReasons: reasons,
      });

      cards.push({
        id: card.id ?? null,
        externalReference: card.external_reference || '',
        lenderName: card.lender_name,
        accountStatus: card.account_status,
        creditLimitPaise: limitPaise ?? null,
        creditLimit: paiseToRupees(limitPaise),
        outstandingBalancePaise: balancePaise ?? null,
        outstandingBalance: paiseToRupees(balancePaise),
        utilizationPercent: null,
        includedInAggregate: false,
        exclusionReason: reasons.join(', '),
        isOverLimit: false,
        aboveThreshold: false,
        reductionToTargetPaise: null,
        reductionToTarget: null,
        targetPercent: threshold,
      });
      continue;
    }

    const utilizationPercent = computeUtilizationPercent(balancePaise, limitPaise);
    const isOverLimit = utilizationPercent > 100;
    const aboveThreshold = utilizationPercent > threshold;
    const reductionToTargetPaise = computeReductionPaise(balancePaise, limitPaise, threshold);

    if (isOverLimit) overLimitCount += 1;

    knownBalancePaise += balancePaise;
    knownLimitPaise += limitPaise;

    cards.push({
      id: card.id ?? null,
      externalReference: card.external_reference || '',
      lenderName: card.lender_name,
      accountStatus: card.account_status,
      creditLimitPaise: limitPaise,
      creditLimit: paiseToRupees(limitPaise),
      outstandingBalancePaise: balancePaise,
      outstandingBalance: paiseToRupees(balancePaise),
      utilizationPercent,
      includedInAggregate: true,
      exclusionReason: null,
      isOverLimit,
      aboveThreshold,
      reductionToTargetPaise,
      reductionToTarget: paiseToRupees(reductionToTargetPaise),
      targetPercent: threshold,
    });
  }

  const includedCardCount = cards.filter((c) => c.includedInAggregate).length;
  const isPartial = excludedCards.length > 0;
  const aggregatePercent =
    knownLimitPaise > 0
      ? computeUtilizationPercent(knownBalancePaise, knownLimitPaise)
      : null;

  const aggregateReductionPaise =
    knownLimitPaise > 0
      ? computeReductionPaise(knownBalancePaise, knownLimitPaise, threshold)
      : null;

  return {
    thresholdPercent: threshold,
    guidelineNote: `The ${threshold}% figure is an educational guideline for revolving credit cards, not an official universal CIBIL or bureau cutoff.`,
    totalActiveCardCount: creditCards.length,
    includedCardCount,
    excludedCardCount: excludedCards.length,
    isPartial,
    isOverLimit: aggregatePercent !== null && aggregatePercent > 100,
    overLimitCardCount: overLimitCount,
    knownBalancePaise,
    knownBalance: paiseToRupees(knownBalancePaise),
    knownLimitPaise,
    knownLimit: paiseToRupees(knownLimitPaise),
    aggregateUtilizationPercent: aggregatePercent,
    aggregateReductionToTargetPaise: aggregateReductionPaise,
    aggregateReductionToTarget: paiseToRupees(aggregateReductionPaise),
    cards,
    excludedCards,
  };
}

/**
 * What-if simulator for P1 payment/utilization planner.
 * Never claims a guaranteed score increase.
 */
export function simulateUtilizationChange(accounts = [], plannedPayments = [], thresholdPercent = 30) {
  const paymentMap = new Map();
  for (const item of plannedPayments) {
    const key = String(item.accountId ?? item.externalReference ?? '');
    const paise = Number.isSafeInteger(item.paymentPaise) ? Math.max(0, item.paymentPaise) : 0;
    paymentMap.set(key, (paymentMap.get(key) || 0) + paise);
  }

  const adjustedAccounts = accounts.map((acc) => {
    const keyById = String(acc.id ?? '');
    const keyByRef = String(acc.external_reference ?? '');
    const reduction = paymentMap.get(keyById) ?? paymentMap.get(keyByRef) ?? 0;
    if (
      acc.account_type !== 'credit_card' ||
      !Number.isSafeInteger(acc.outstanding_balance_paise) ||
      reduction <= 0
    ) {
      return acc;
    }
    return {
      ...acc,
      outstanding_balance_paise: Math.max(0, acc.outstanding_balance_paise - reduction),
    };
  });

  const before = calculateUtilization(accounts, thresholdPercent);
  const after = calculateUtilization(adjustedAccounts, thresholdPercent);

  return {
    before,
    after,
    deltaPercent:
      before.aggregateUtilizationPercent !== null && after.aggregateUtilizationPercent !== null
        ? Number((after.aggregateUtilizationPercent - before.aggregateUtilizationPercent).toFixed(2))
        : null,
    disclaimer:
      'Simulation only. Shows arithmetic utilization change if the lender reports the lower balance on a subsequent snapshot. Does not predict or guarantee any credit score change.',
  };
}

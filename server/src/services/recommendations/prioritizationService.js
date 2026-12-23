/**
 * Deterministic, transparent case prioritization.
 *
 * Ordering follows the MVP specification (application workflow order, NOT a
 * bureau scoring formula):
 * 1. Serious overdue or delinquency concerns.
 * 2. Potential identity or ownership discrepancies (not mine / unrecognized enquiry).
 * 3. Other potentially inaccurate report entries (closed-still-active, duplicates).
 * 4. Upcoming repayment risks.
 * 5. High credit utilization.
 * 6. Frequent recent enquiries.
 * 7. Longer-term credit history education / data completeness.
 */

export const PRIORITY_BANDS = {
  OVERDUE_DELINQUENCY: { rank: 1, label: 'Serious overdue / delinquency' },
  IDENTITY_OWNERSHIP: { rank: 2, label: 'Potential identity or ownership discrepancy' },
  REPORT_INACCURACY: { rank: 3, label: 'Potential inaccurate report entry' },
  UPCOMING_RISK: { rank: 4, label: 'Upcoming repayment risk' },
  HIGH_UTILIZATION: { rank: 5, label: 'High revolving utilization' },
  RECENT_ENQUIRIES: { rank: 6, label: 'Multiple recent enquiries' },
  HISTORY_EDUCATION: { rank: 7, label: 'Credit history education & data completeness' },
};

const SEVERITY_WEIGHT = {
  critical: 500,
  high: 350,
  medium: 200,
  low: 100,
  info: 50,
};

const URGENCY_WEIGHT = {
  immediate: 120,
  soon: 80,
  normal: 40,
  low: 10,
};

const CONFIDENCE_WEIGHT = {
  high: 30,
  medium: 20,
  low: 10,
};

export function scorePriority({ priorityRank, severity, urgency, confidence }) {
  return (
    (SEVERITY_WEIGHT[severity] || 0) +
    (URGENCY_WEIGHT[urgency] || 0) +
    (CONFIDENCE_WEIGHT[confidence] || 0) +
    Math.max(0, 10 - priorityRank)
  );
}

/**
 * Deterministic comparator for ordering cases.
 * Tie-breakers: priority_rank ASC, priority_score DESC, rule_code ASC, dedupe_key ASC.
 */
export function compareCases(a, b) {
  if (a.priority_rank !== b.priority_rank) return a.priority_rank - b.priority_rank;
  if (a.priority_score !== b.priority_score) return b.priority_score - a.priority_score;
  const ruleCmp = String(a.rule_code).localeCompare(String(b.rule_code));
  if (ruleCmp !== 0) return ruleCmp;
  return String(a.dedupe_key).localeCompare(String(b.dedupe_key));
}

export function explainPriority(item) {
  const band = Object.values(PRIORITY_BANDS).find((b) => b.rank === item.priority_rank);
  return {
    bandLabel: band ? band.label : 'General review',
    basis: `Workflow band ${item.priority_rank} (${band ? band.label : 'General'}), severity: ${item.severity}, urgency: ${item.urgency}, confidence: ${item.confidence}. Application prioritization only — not a bureau score formula.`,
  };
}

export function formatINRFromRupees(amount) {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return 'Not supplied';
  }
  const num = Number(amount);
  const hasDecimals = Math.abs(num % 1) > 0.001;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatINRFromPaise(paise) {
  if (paise === null || paise === undefined) return 'Not supplied';
  return formatINRFromRupees(paise / 100);
}

export function formatDate(isoDate) {
  if (!isoDate) return '—';
  const clean = String(isoDate).slice(0, 10);
  const [y, m, d] = clean.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function humanizeLabel(str) {
  if (!str) return '';
  return String(str)
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function statusMeta(status) {
  const map = {
    open: { label: 'Open', tone: 'neutral' },
    action_planned: { label: 'Action planned', tone: 'info' },
    action_reported_complete: { label: 'Action reported complete', tone: 'warning' },
    awaiting_report: { label: 'Awaiting newer report', tone: 'warning' },
    confirmed: { label: 'Confirmed in newer report', tone: 'confirmed' },
    unresolved: { label: 'Still present in newer report', tone: 'danger' },
    needs_manual_review: { label: 'Needs manual review', tone: 'warning' },
  };
  return map[status] || { label: humanizeLabel(status), tone: 'neutral' };
}

export function severityMeta(severity) {
  const map = {
    critical: { label: 'Critical', tone: 'danger' },
    high: { label: 'High', tone: 'danger' },
    medium: { label: 'Medium', tone: 'warning' },
    low: { label: 'Low', tone: 'info' },
    info: { label: 'Info', tone: 'neutral' },
  };
  return map[severity] || { label: humanizeLabel(severity), tone: 'neutral' };
}

export function disputeStatusMeta(status) {
  const map = {
    draft: { label: 'Draft', tone: 'neutral' },
    filed: { label: 'Filed', tone: 'info' },
    under_review: { label: 'Under review', tone: 'warning' },
    response_received: { label: 'Response received', tone: 'info' },
    resolved: { label: 'Resolved', tone: 'confirmed' },
    rejected: { label: 'Rejected', tone: 'danger' },
    escalated: { label: 'Escalated', tone: 'danger' },
  };
  return map[status] || { label: humanizeLabel(status), tone: 'neutral' };
}

/**
 * Safe integer-paise monetary utilities.
 *
 * All monetary amounts in CreditTrail are stored in SQLite as INTEGER paise
 * (₹1 = 100 paise) to avoid IEEE-754 floating-point precision drift.
 * Percentage utilization uses BigInt basis points (1% = 100 bps) for exact
 * two-decimal rounding.
 */

const DECIMAL_RE = /^-?\d+(?:\.\d{1,2})?$/;

/**
 * Convert a rupee input (number or string) to integer paise without float drift.
 * Returns null if input is null, undefined, or empty string.
 */
export function rupeesToPaise(input) {
  if (input === null || input === undefined || input === '') return null;

  let str;
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) {
      throw new RangeError('Monetary amount must be a finite number.');
    }
    str = input.toFixed(2);
  } else if (typeof input === 'string') {
    str = input.trim().replaceAll(',', '');
    if (str === '') return null;
  } else {
    throw new TypeError('Monetary amount must be a number or string.');
  }

  if (!DECIMAL_RE.test(str)) {
    throw new RangeError('Monetary amount may have at most 2 decimal places.');
  }

  const isNegative = str.startsWith('-');
  const unsigned = isNegative ? str.slice(1) : str;
  const [rupeePart, paisePart = ''] = unsigned.split('.');
  const paddedPaise = paisePart.padEnd(2, '0');
  const total = Number(rupeePart) * 100 + Number(paddedPaise);

  if (!Number.isSafeInteger(total)) {
    throw new RangeError('Monetary amount exceeds safe integer range.');
  }

  return isNegative ? -total : total;
}

/**
 * Convert integer paise back to a rupee number with exact 2-decimal representation.
 * Returns null if paise is null or undefined.
 */
export function paiseToRupees(paise) {
  if (paise === null || paise === undefined) return null;
  if (!Number.isSafeInteger(paise)) {
    throw new RangeError('Paise value must be a safe integer.');
  }
  return paise / 100;
}

/**
 * Format integer paise into Indian rupee notation (e.g. "₹1,20,000" or "₹1,20,000.50").
 */
export function formatINR(paise) {
  if (paise === null || paise === undefined) return 'Not supplied';
  const rupees = paise / 100;
  const showDecimals = paise % 100 !== 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rupees);
}

/**
 * Compute utilization percentage rounded half-up to 2 decimal places using BigInt.
 * Returns null if creditLimitPaise is missing, <= 0, or balancePaise is missing.
 */
export function computeUtilizationPercent(balancePaise, limitPaise) {
  if (
    balancePaise === null ||
    balancePaise === undefined ||
    limitPaise === null ||
    limitPaise === undefined ||
    !Number.isSafeInteger(balancePaise) ||
    !Number.isSafeInteger(limitPaise) ||
    limitPaise <= 0
  ) {
    return null;
  }

  const bal = BigInt(balancePaise);
  const lim = BigInt(limitPaise);
  const isNegative = bal < 0n;
  const absBal = isNegative ? -bal : bal;

  // Percentage * 100 (basis points), rounded half-up:
  // floor((absBal * 10000 + lim / 2) / lim)
  const bps = (absBal * 10000n + lim / 2n) / lim;
  const signedBps = isNegative ? -bps : bps;
  return Number(signedBps) / 100;
}

/**
 * Compute the rupee (in paise) reduction needed to bring utilization down to targetPercent.
 * Uses integer arithmetic rounded UP so the resulting utilization is <= targetPercent.
 */
export function computeReductionPaise(balancePaise, limitPaise, targetPercent) {
  if (
    !Number.isSafeInteger(balancePaise) ||
    !Number.isSafeInteger(limitPaise) ||
    limitPaise <= 0 ||
    !Number.isFinite(targetPercent) ||
    targetPercent < 0
  ) {
    return null;
  }

  // Convert targetPercent to basis points (e.g., 30% -> 3000 bps)
  const targetBps = BigInt(Math.round(targetPercent * 100));
  const lim = BigInt(limitPaise);
  // Target max balance in paise (floor so we never exceed target)
  const targetMaxBalancePaise = (lim * targetBps) / 10000n;
  const bal = BigInt(balancePaise);

  if (bal <= targetMaxBalancePaise) {
    return 0;
  }

  return Number(bal - targetMaxBalancePaise);
}

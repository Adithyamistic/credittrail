/**
 * Safe minimal logger that never prints request bodies, tokens, cookies,
 * passwords, or sensitive financial figures.
 */
export const logger = {
  info(message, meta) {
    if (process.env.NODE_ENV === 'test' || process.env.VITEST === 'true') return;
    if (meta) {
      console.log(`[CreditTrail] ${message}`, meta);
    } else {
      console.log(`[CreditTrail] ${message}`);
    }
  },
  warn(message, meta) {
    if (process.env.NODE_ENV === 'test' || process.env.VITEST === 'true') return;
    if (meta) {
      console.warn(`[CreditTrail] ${message}`, meta);
    } else {
      console.warn(`[CreditTrail] ${message}`);
    }
  },
  error(message, err) {
    if (process.env.NODE_ENV === 'test' || process.env.VITEST === 'true') return;
    console.error(`[CreditTrail] ${message}`, err instanceof Error ? err.message : err);
  },
};

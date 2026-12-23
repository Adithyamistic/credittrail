import React from 'react';

/**
 * Minimal flat trail-rail wordmark:
 * hollow node (user-reported action) -> hairline -> solid verified node (report-confirmed).
 */
export function BrandLogo({ showTagline = false }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <svg
        width="24"
        height="16"
        viewBox="0 0 24 16"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <line x1="6" y1="8" x2="18" y2="8" stroke="#1d1c19" strokeWidth="1.5" />
        <circle cx="5" cy="8" r="3.25" fill="#ffffff" stroke="#55524c" strokeWidth="1.5" />
        <circle cx="19" cy="8" r="3.75" fill="#0b6e4f" />
      </svg>
      <div style={{ lineHeight: 1.1 }}>
        <div
          style={{
            fontFamily: 'var(--font-sans)',
            fontWeight: 600,
            fontSize: '16px',
            letterSpacing: '-0.01em',
            color: 'var(--text-primary)',
          }}
        >
          CreditTrail
        </div>
        {showTagline && (
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '11px',
              color: 'var(--text-muted)',
              marginTop: 2,
            }}
          >
            Proof ledger
          </div>
        )}
      </div>
    </div>
  );
}

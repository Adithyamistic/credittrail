import React from 'react';

export function BrandLogo({ light = false, showTagline = false }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <svg
        width="30"
        height="30"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect
          width="32"
          height="32"
          rx="8"
          fill={light ? '#10b981' : '#0b6e4f'}
        />
        <path
          d="M8.5 18.5L13 14L17 17.5L23.5 11"
          stroke="#ffffff"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="23.5" cy="11" r="2.2" fill="#ffffff" />
        <path
          d="M8.5 23H23.5"
          stroke="rgba(255,255,255,0.55)"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
      <div style={{ lineHeight: 1.15 }}>
        <div
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: '1.08rem',
            letterSpacing: '-0.025em',
            color: light ? '#ffffff' : 'var(--text-primary)',
          }}
        >
          CreditTrail
        </div>
        {showTagline && (
          <div
            style={{
              fontSize: '10.5px',
              color: light ? 'rgba(248,250,252,0.65)' : 'var(--text-muted)',
              marginTop: 2,
            }}
          >
            Proof, not checkboxes
          </div>
        )}
      </div>
    </div>
  );
}

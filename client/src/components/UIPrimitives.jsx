import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';

export function Badge({ tone = 'neutral', children, className = '' }) {
  return <span className={`badge badge-${tone} ${className}`}>{children}</span>;
}

export function Alert({ tone = 'info', title, children }) {
  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'danger'
        ? AlertCircle
        : tone === 'warning'
          ? AlertTriangle
          : Info;
  return (
    <div className={`alert alert-${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <Icon size={16} style={{ flexShrink: 0, marginTop: 2 }} />
      <div style={{ flex: 1 }}>
        {title && <strong style={{ display: 'block', marginBottom: 2 }}>{title}</strong>}
        {children}
      </div>
    </div>
  );
}

export function LoadingState({ label = 'Loading...' }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        padding: '48px 16px',
        color: 'var(--text-secondary)',
      }}
    >
      <div className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="card empty-state">
      {Icon && (
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: 'var(--bg-subtle)',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon size={22} />
        </div>
      )}
      <h3>{title}</h3>
      <p style={{ maxWidth: '48ch' }}>{description}</p>
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </div>
  );
}

export function UtilizationBar({ percent, threshold = 30 }) {
  if (percent === null || percent === undefined) {
    return (
      <div className="field-hint" style={{ fontStyle: 'italic' }}>
        Not calculated — positive credit limit or balance missing.
      </div>
    );
  }
  const clamped = Math.min(100, Math.max(0, percent));
  const color =
    percent > 100
      ? '#b91c1c'
      : percent > 70
        ? '#c2410c'
        : percent > threshold
          ? '#d97706'
          : '#0b6e4f';
  return (
    <div>
      <div className="util-track" aria-label={`Utilization ${percent}%`}>
        <div
          className="util-fill"
          style={{ width: `${clamped}%`, backgroundColor: color }}
        />
        <div
          className="util-marker"
          style={{ left: `${Math.min(100, Math.max(0, threshold))}%` }}
          title={`${threshold}% educational guideline`}
        />
      </div>
    </div>
  );
}

export function Modal({ title, onClose, children }) {
  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="row-between" style={{ marginBottom: 16 }}>
          <h2>{title}</h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

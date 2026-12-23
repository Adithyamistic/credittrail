import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  FileSearch,
  GitCompareArrows,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo.jsx';
import { Alert } from '../components/UIPrimitives.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const WORKFLOW_STEPS = [
  {
    icon: FileSearch,
    title: '1. Review & Diagnose',
    text: 'Enter a credit report snapshot manually and inspect deterministic checks across utilization, overdues, enquiries, and accuracy.',
  },
  {
    icon: ClipboardList,
    title: '2. Prioritize & Act',
    text: 'See ordered, plain-language cases. Record payments, lender calls, or disputes — without confusing checkboxes for proof.',
  },
  {
    icon: GitCompareArrows,
    title: '3. Re-check & Verify',
    text: 'Add a newer report after the next reporting cycle. Compare snapshots side-by-side to confirm whether each issue actually changed.',
  },
];

export function LandingPage() {
  const { user, register, loadDemoData } = useAuth();
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleLaunchDemo = async () => {
    setError('');
    setDemoLoading(true);
    try {
      if (user) {
        await loadDemoData();
        navigate('/dashboard');
        return;
      }
      const unique = `${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      await register({
        name: 'Priya Sharma (Demo)',
        email: `demo.${unique}@credittrail.local`,
        password: `DemoUser!${unique}`,
        goal: 'Prepare credit profile for a future home loan (fictional demo)',
        cityRegion: 'Mumbai region',
        acceptConsent: true,
      });
      await loadDemoData();
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Unable to launch demo profile right now.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="public-page">
      <header className="public-nav">
        <BrandLogo />
        <div className="row">
          {user ? (
            <Link to="/dashboard" className="btn btn-primary btn-sm">
              Go to Dashboard
              <ArrowRight size={14} />
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm">
                Sign in
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Create account
              </Link>
            </>
          )}
        </div>
      </header>

      <main style={{ flex: 1 }}>
        <section className="hero-section">
          <div className="stack-lg">
            <div>
              <span className="badge badge-confirmed" style={{ marginBottom: 14 }}>
                <ShieldCheck size={13} />
                Deterministic rules · Zero invented score predictions
              </span>
              <h1 className="hero-title">
                Know what to fix first.
                <br />
                Know whether it got fixed.
              </h1>
              <p
                style={{
                  fontSize: '1.05rem',
                  marginTop: 16,
                  maxWidth: '52ch',
                  color: 'var(--text-secondary)',
                }}
              >
                CreditTrail turns your credit report into a prioritized action plan and tracks
                each case until a newer report confirms the change. Built for Indian borrowers
                who want clarity before their next loan.
              </p>
            </div>

            {error && <Alert tone="danger">{error}</Alert>}

            <div className="row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleLaunchDemo}
                disabled={demoLoading}
              >
                <Sparkles size={16} />
                {demoLoading ? 'Preparing Priya Demo...' : "Explore Priya's Fictional Demo"}
              </button>
              <Link to="/register" className="btn btn-secondary">
                Start with your own report
              </Link>
            </div>

            <div className="field-hint">
              Demo creates an isolated local sample session with fictional Indian borrower data.
              No live bureau connection, PAN, Aadhaar, card numbers, or OTPs are ever asked for.
            </div>
          </div>

          <div className="card stack" style={{ padding: 24, boxShadow: 'var(--shadow-md)' }}>
            <div className="row-between">
              <h3>Proof, not checkboxes</h3>
              <span className="badge badge-info">Core principle</span>
            </div>
            <hr className="divider" />
            <div className="stack" style={{ gap: 12 }}>
              <div
                style={{
                  padding: 12,
                  borderRadius: 10,
                  background: 'var(--status-warning-bg)',
                  border: '1px solid var(--status-warning-border)',
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--status-warning-fg)' }}>
                  Step A — User records an action
                </div>
                <div style={{ fontSize: 13, marginTop: 3, color: 'var(--text-primary)' }}>
                  “Paid ₹60,000 toward card balance” → Marked <strong>awaiting newer report</strong>,
                  never auto-closed.
                </div>
              </div>
              <div
                style={{
                  padding: 12,
                  borderRadius: 10,
                  background: 'var(--status-confirmed-bg)',
                  border: '1px solid var(--status-confirmed-border)',
                }}
              >
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: 'var(--status-confirmed-fg)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <CheckCircle2 size={14} />
                  Step B — Newer report confirms change
                </div>
                <div style={{ fontSize: 13, marginTop: 3, color: 'var(--text-primary)' }}>
                  CIBIL snapshot shows 78% → 28% utilization →{' '}
                  <strong>Confirmed in newer report</strong>.
                </div>
              </div>
              <div
                style={{
                  padding: 12,
                  borderRadius: 10,
                  background: 'var(--status-danger-bg)',
                  border: '1px solid var(--status-danger-border)',
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--status-danger-fg)' }}>
                  Step C — Or issue remains open
                </div>
                <div style={{ fontSize: 13, marginTop: 3, color: 'var(--text-primary)' }}>
                  Overdue EMI still listed → Case stays <strong>unresolved</strong> with next steps
                  to verify with the lender or bureau.
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          style={{
            maxWidth: 1100,
            margin: '0 auto',
            padding: '12px 24px 56px',
          }}
        >
          <div className="grid-3">
            {WORKFLOW_STEPS.map(({ icon: Icon, title, text }) => (
              <div key={title} className="card stack">
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 10,
                    background: 'var(--brand-primary-soft)',
                    color: 'var(--brand-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon size={20} />
                </div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer
        style={{
          borderTop: '1px solid var(--border-subtle)',
          background: 'var(--bg-surface)',
          padding: '18px 24px',
          textAlign: 'center',
          fontSize: 12.5,
          color: 'var(--text-muted)',
        }}
      >
        CreditTrail — Sure Financial Full-Stack Assignment MVP. Manual report-entry workflow only;
        not connected to CIBIL, Experian, Equifax, or CRIF High Mark. Not legal or lending advice.
      </footer>
    </div>
  );
}

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, FileSpreadsheet } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo.jsx';
import { Alert, Badge } from '../components/UIPrimitives.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const LEDGER_ROWS = [
  {
    node: 'trail-node-solid',
    ref: 'CC-DEMO-01',
    title: 'HDFC Regalia Card (Demo)',
    detail: 'Reported balance fell ₹93,600 → ₹33,600 · Utilization 78% → 28%',
    date: 'CIBIL · 16 Dec 2026',
    status: 'Confirmed',
    tone: 'confirmed',
  },
  {
    node: 'trail-node-danger',
    ref: 'PL-DEMO-01',
    title: 'Axis Personal Loan (Demo)',
    detail: 'Overdue ₹14,200 still present in newer report · Marker 030',
    date: 'CIBIL · 16 Dec 2026',
    status: 'Unresolved',
    tone: 'danger',
  },
  {
    node: 'trail-node-warning',
    ref: 'CD-DEMO-01',
    title: 'Bajaj Finserv CD Loan (Demo)',
    detail: 'Dispute DEMO-CIBIL-2026-8841 under review · 25 of 30 days elapsed',
    date: 'Filed 28 Nov 2026',
    status: 'Dispute open',
    tone: 'warning',
  },
  {
    node: 'trail-node-hollow',
    ref: 'ENQ-DEMO-03',
    title: 'Unknown NBFC Finance (Demo)',
    detail: 'Verification request sent by borrower · Awaiting next cycle',
    date: 'Logged 18 Dec 2026',
    status: 'Awaiting report',
    tone: 'neutral',
  },
];

const WORKFLOW_ITEMS = [
  {
    num: '01',
    title: 'Review a snapshot',
    text: 'Enter accounts, balances, credit limits, and enquiries manually from a credit report PDF without sharing PAN, Aadhaar, card numbers, or OTPs.',
  },
  {
    num: '02',
    title: 'Act on ordered cases',
    text: 'Deterministic rules flag overdues, high utilization, unrecognized enquiries, and discrepancies, and separate user-reported actions from verified outcomes.',
  },
  {
    num: '03',
    title: 'Verify in a newer report',
    text: 'Compare the next snapshot side by side after the reporting cycle. Each case updates to confirmed, unresolved, or awaiting newer report.',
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
      setError(err.message || 'Unable to launch demo profile right now');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="public-page">
      <header className="public-nav">
        <BrandLogo />
        <div className="row" style={{ gap: 16 }}>
          {user ? (
            <Link to="/dashboard" className="btn btn-primary btn-sm">
              Open dashboard
              <ArrowRight size={16} strokeWidth={1.5} />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                style={{ fontSize: 14, color: 'var(--text-secondary)', fontWeight: 500 }}
              >
                Sign in
              </Link>
              <Link to="/register" className="btn btn-ink btn-sm">
                Create account
              </Link>
            </>
          )}
        </div>
      </header>

      <main style={{ flex: 1 }}>
        <section className="hero-section">
          <div className="stack-lg">
            <div className="stack">
              <h1 className="hero-title">
                Know what to fix first.
                <br />
                Know whether it got fixed.
              </h1>
              <p className="hero-subhead">
                CreditTrail turns Indian credit reports into an ordered action ledger and keeps
                every case open until a newer report confirms the change
              </p>
            </div>

            {error && <Alert tone="danger">{error}</Alert>}

            <div className="row" style={{ gap: 12 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleLaunchDemo}
                disabled={demoLoading}
              >
                <FileSpreadsheet size={16} strokeWidth={1.5} />
                {demoLoading ? 'Preparing demo' : "Explore Priya's Fictional Demo"}
              </button>
              <Link to="/register" className="btn btn-secondary">
                Enter your own report
              </Link>
            </div>

            <div className="field-hint" style={{ maxWidth: '52ch' }}>
              Deterministic rules with zero invented score predictions. Demo uses fictional data
              in an isolated local session with no live bureau link
            </div>
          </div>

          <div className="ledger-preview" aria-label="Sample verification ledger preview">
            <div className="ledger-preview-bar">
              <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                Verification ledger — Priya Sharma (fictional demo)
              </span>
              <span className="mono">31 Oct → 16 Dec 2026</span>
            </div>

            {LEDGER_ROWS.map((row) => (
              <div key={row.ref} className="ledger-row">
                <div className="ledger-rail-col">
                  <span className={`trail-node ${row.node}`} />
                </div>
                <div className="stack-sm" style={{ gap: 4, minWidth: 0 }}>
                  <div className="row" style={{ gap: 8 }}>
                    <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                      {row.title}
                    </span>
                    <span className="meta-text">{row.ref}</span>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    {row.detail}
                  </div>
                  <div className="meta-text">{row.date}</div>
                </div>
                <Badge tone={row.tone}>{row.status}</Badge>
              </div>
            ))}

            <div
              className="row-between"
              style={{
                padding: '12px 20px',
                background: 'var(--bg-subtle)',
                borderTop: '1px solid var(--border-subtle)',
                fontSize: 12,
                color: 'var(--text-muted)',
              }}
            >
              <span className="row" style={{ gap: 16 }}>
                <span className="row" style={{ gap: 6 }}>
                  <span className="trail-node trail-node-hollow" /> User-reported
                </span>
                <span className="row" style={{ gap: 6 }}>
                  <span className="trail-node trail-node-solid" /> Report-verified
                </span>
              </span>
              <span className="mono">Proof, not checkboxes</span>
            </div>
          </div>
        </section>

        <section
          style={{
            maxWidth: 1200,
            margin: '0 auto',
            padding: '32px 32px 80px',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <div className="grid-3" style={{ gap: 32 }}>
            {WORKFLOW_ITEMS.map(({ num, title, text }) => (
              <div key={num} className="stack-sm">
                <span className="meta-text">{num}</span>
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
          background: 'var(--bg-landing)',
          padding: '20px 32px',
          textAlign: 'center',
          fontSize: 12,
          color: 'var(--text-muted)',
        }}
      >
        CreditTrail — Sure Financial full-stack assignment MVP. Manual report-entry workflow only;
        not connected to CIBIL, Experian, Equifax, or CRIF High Mark. Not legal or lending advice
      </footer>
    </div>
  );
}

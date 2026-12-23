import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  FilePlus2,
  FileText,
  GitCompareArrows,
  Sparkles,
} from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  Alert,
  Badge,
  EmptyState,
  LoadingState,
  UtilizationBar,
} from '../components/UIPrimitives.jsx';
import {
  formatDate,
  formatINRFromPaise,
  severityMeta,
  statusMeta,
} from '../utils/format.js';

export function DashboardPage() {
  const { loadDemoData } = useAuth();
  const [overview, setOverview] = useState(null);
  const [factors, setFactors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [demoLoading, setDemoLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, facRes] = await Promise.all([api.getOverview(), api.getFactors()]);
      setOverview(ovRes.data);
      setFactors(facRes.data.factors || []);
    } catch (err) {
      setError(err.message || 'Failed to load credit overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleLoadDemo = async () => {
    setDemoLoading(true);
    try {
      await loadDemoData();
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to load demo data.');
    } finally {
      setDemoLoading(false);
    }
  };

  if (loading) return <LoadingState label="Analyzing your credit profile..." />;
  if (error) return <Alert tone="danger">{error}</Alert>;

  const analysis = overview?.analysis;
  const caseSummary = overview?.caseSummary;
  const util = analysis?.utilization;
  const latestVerification = overview?.latestVerification;

  if (!analysis?.hasSnapshot) {
    return (
      <div className="stack-lg">
        <div className="page-header">
          <div>
            <h1>Welcome to CreditTrail</h1>
            <p className="page-subtitle">
              Add your first credit report snapshot to generate a prioritized, evidence-backed
              improvement plan — or explore Priya&apos;s fictional sample profile right now.
            </p>
          </div>
        </div>

        <EmptyState
          icon={FileText}
          title="No credit report snapshot yet"
          description="CreditTrail does not connect to live bureaus. Enter your report details manually from a bureau PDF, or load Priya's fictional Mumbai borrower demo (2 snapshots, 4+ cases, verified & unresolved examples)."
          action={
            <div className="row" style={{ justifyContent: 'center' }}>
              <Link to="/reports" className="btn btn-primary">
                <FilePlus2 size={16} />
                Add report snapshot
              </Link>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleLoadDemo}
                disabled={demoLoading}
              >
                <Sparkles size={16} />
                {demoLoading ? 'Loading demo...' : 'Load Priya Demo Profile'}
              </button>
            </div>
          }
        />
      </div>
    );
  }

  const topCase = caseSummary?.highestPriorityCase;

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <div className="row" style={{ marginBottom: 6 }}>
            <Badge tone={analysis.dataSource === 'demo' ? 'warning' : 'info'}>
              {analysis.dataSource === 'demo' ? 'Fictional demo snapshot' : 'Manually entered snapshot'}
            </Badge>
            <span className="field-hint">
              {analysis.bureau} · Report dated {formatDate(analysis.reportDate)}
            </span>
          </div>
          <h1>Credit Profile Overview</h1>
          <p className="page-subtitle">
            Summary based strictly on your supplied report snapshot. CreditTrail never predicts
            future scores or guarantees improvements.
          </p>
        </div>

        <div className="row">
          <Link to="/reports" className="btn btn-secondary btn-sm">
            <FilePlus2 size={14} />
            Add newer report
          </Link>
          <Link to="/progress" className="btn btn-primary btn-sm">
            <GitCompareArrows size={14} />
            Compare reports
          </Link>
        </div>
      </div>

      {/* Top 4 summary KPIs */}
      <div className="grid-4">
        <div className="card card-compact">
          <div className="metric-label">Supplied Score</div>
          <div className="metric-value">
            {analysis.score !== null && analysis.score !== undefined ? analysis.score : '—'}
          </div>
          <div className="metric-meta">
            {analysis.bureau} · {formatDate(analysis.reportDate)}
          </div>
        </div>

        <div className="card card-compact">
          <div className="metric-label">Known Utilization</div>
          <div className="metric-value">
            {util.aggregateUtilizationPercent !== null ? `${util.aggregateUtilizationPercent}%` : '—'}
          </div>
          <div className="metric-meta">
            {util.isPartial
              ? `Partial (${util.includedCardCount}/${util.totalActiveCardCount} cards)`
              : `${util.includedCardCount} card(s) included`}
          </div>
        </div>

        <div className="card card-compact">
          <div className="metric-label">Open Cases</div>
          <div className="metric-value">{caseSummary.openCount}</div>
          <div className="metric-meta">
            {caseSummary.confirmedCount} confirmed · {caseSummary.unresolvedCount} unresolved ·{' '}
            {caseSummary.awaitingReportCount} awaiting
          </div>
        </div>

        <div className="card card-compact">
          <div className="metric-label">Data Completeness</div>
          <div className="metric-value">{analysis.completeness.percent}%</div>
          <div className="metric-meta">{analysis.completeness.label}</div>
        </div>
      </div>

      {/* Highest Priority Action + Verification Status */}
      <div className="grid-2">
        <div className="card stack">
          <div className="row-between">
            <h3>Highest-priority action</h3>
            {topCase && (
              <Badge tone={severityMeta(topCase.severity).tone}>
                {severityMeta(topCase.severity).label} priority
              </Badge>
            )}
          </div>
          {topCase ? (
            <>
              <div style={{ fontWeight: 600, fontSize: 15, color: 'var(--text-primary)' }}>
                {topCase.title}
              </div>
              <p>{topCase.description}</p>
              <div className="row-between" style={{ marginTop: 4 }}>
                <Badge tone={statusMeta(topCase.status).tone}>
                  {statusMeta(topCase.status).label}
                </Badge>
                <Link to={`/cases/${topCase.id}`} className="btn btn-primary btn-sm">
                  Open case
                  <ArrowRight size={14} />
                </Link>
              </div>
            </>
          ) : (
            <Alert tone="success" title="All tracked cases confirmed">
              Every tracked case has been confirmed in a newer supplied report.
            </Alert>
          )}
        </div>

        <div className="card stack">
          <div className="row-between">
            <h3>Latest verification outcome</h3>
            <Link to="/progress" style={{ fontSize: 12.5, fontWeight: 600 }}>
              View all comparisons →
            </Link>
          </div>
          {latestVerification ? (
            <>
              <div className="row">
                <Badge
                  tone={
                    latestVerification.verification_status === 'confirmed'
                      ? 'confirmed'
                      : latestVerification.verification_status === 'unresolved'
                        ? 'danger'
                        : 'warning'
                  }
                >
                  {latestVerification.verification_status === 'confirmed' && (
                    <CheckCircle2 size={12} />
                  )}
                  {statusMeta(latestVerification.verification_status).label}
                </Badge>
                <span className="field-hint">
                  {latestVerification.newer_bureau} · {formatDate(latestVerification.newer_report_date)}
                </span>
              </div>
              <div style={{ fontWeight: 600 }}>{latestVerification.case_title}</div>
              <p>{latestVerification.evidence_summary}</p>
            </>
          ) : (
            <p>
              No report comparisons run yet. After recording actions, add a newer snapshot to
              verify whether entries updated.
            </p>
          )}
        </div>
      </div>

      {/* Card Utilization Breakdown */}
      <div className="card stack">
        <div className="row-between">
          <div>
            <h2>Credit card utilization</h2>
            <p className="field-hint" style={{ marginTop: 2 }}>
              {util.guidelineNote}
            </p>
          </div>
          {util.isPartial && <Badge tone="warning">Partial calculation</Badge>}
        </div>

        {util.cards.length === 0 ? (
          <p>No active credit cards found in this snapshot.</p>
        ) : (
          <div className="stack" style={{ gap: 14 }}>
            {util.cards.map((card, idx) => (
              <div
                key={card.id ?? idx}
                style={{
                  padding: 14,
                  borderRadius: 10,
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-canvas)',
                }}
              >
                <div className="row-between" style={{ marginBottom: 8 }}>
                  <div>
                    <strong>{card.lenderName}</strong>
                    {card.externalReference && (
                      <span className="field-hint" style={{ marginLeft: 8 }}>
                        ({card.externalReference})
                      </span>
                    )}
                  </div>
                  <div className="row">
                    {card.isOverLimit && <Badge tone="danger">Over limit</Badge>}
                    {!card.includedInAggregate && <Badge tone="warning">Excluded</Badge>}
                    <strong className="tabular-nums">
                      {card.utilizationPercent !== null ? `${card.utilizationPercent}%` : '—'}
                    </strong>
                  </div>
                </div>
                <UtilizationBar percent={card.utilizationPercent} threshold={util.thresholdPercent} />
                <div className="row-between field-hint" style={{ marginTop: 6 }}>
                  <span className="tabular-nums">
                    Balance: {formatINRFromPaise(card.outstandingBalancePaise)} · Limit:{' '}
                    {formatINRFromPaise(card.creditLimitPaise)}
                  </span>
                  {card.reductionToTargetPaise > 0 && (
                    <span>
                      Reduce by {formatINRFromPaise(card.reductionToTargetPaise)} to reach{' '}
                      {util.thresholdPercent}% guideline
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 8 Credit Profile Factors: Established / Inferred / Unknown */}
      <div className="card stack">
        <div>
          <h2>Credit profile factors (evidence breakdown)</h2>
          <p className="field-hint" style={{ marginTop: 2 }}>
            Each factor clearly separates what your supplied report establishes, what our rules
            infer, and what remains unknown.
          </p>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Factor</th>
                <th>Established (supplied)</th>
                <th>Inferred (rule check)</th>
                <th>Unknown / Unverified</th>
              </tr>
            </thead>
            <tbody>
              {factors.map((f) => (
                <tr key={f.key}>
                  <td style={{ fontWeight: 600, minWidth: 160 }}>{f.title}</td>
                  <td>{f.established}</td>
                  <td>{f.inferred}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{f.unknown}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Alert tone="info" title="About credit bureaus & reporting cycles">
        {analysis.bureauExplanation}{' '}
        {overview?.reportingRegulation?.caveat}
      </Alert>
    </div>
  );
}

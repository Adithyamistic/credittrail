import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  GitCompareArrows,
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
      setError(err.message || 'Failed to load credit overview');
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
      setError(err.message || 'Failed to load demo data');
    } finally {
      setDemoLoading(false);
    }
  };

  if (loading) return <LoadingState label="Analyzing credit profile" />;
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
            <h1>Credit report overview</h1>
            <p className="page-subtitle">
              Add a credit report snapshot to generate ordered, evidence-backed cases, or load
              Priya&apos;s fictional sample profile
            </p>
          </div>
        </div>

        <EmptyState
          icon={FileText}
          title="No report snapshot entered yet"
          description="CreditTrail does not connect to live bureaus. Enter your report details manually from a bureau PDF, or load Priya's fictional Mumbai borrower demo (two snapshots and five cases across verified, unresolved, and awaiting states)."
          action={
            <div className="row" style={{ justifyContent: 'center' }}>
              <Link to="/reports" className="btn btn-primary">
                <FilePlus2 size={16} strokeWidth={1.5} />
                Add report snapshot
              </Link>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleLoadDemo}
                disabled={demoLoading}
              >
                <FileSpreadsheet size={16} strokeWidth={1.5} />
                {demoLoading ? 'Loading demo' : 'Load Priya demo'}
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
          <h1>Credit profile overview</h1>
          <div className="row" style={{ marginTop: 8, gap: 8 }}>
            <span className="meta-text">
              {analysis.bureau} · {formatDate(analysis.reportDate)}
            </span>
            <span className="meta-text">
              · {analysis.dataSource === 'demo' ? 'fictional demo' : 'manual entry'}
            </span>
          </div>
        </div>

        <div className="row">
          <Link to="/reports" className="btn btn-secondary btn-sm">
            <FilePlus2 size={16} strokeWidth={1.5} />
            Add snapshot
          </Link>
          <Link to="/progress" className="btn btn-primary btn-sm">
            <GitCompareArrows size={16} strokeWidth={1.5} />
            Compare snapshots
          </Link>
        </div>
      </div>

      {/* Compact numbers-only stat strip */}
      <div className="grid-4">
        <div className="card card-compact">
          <div className="metric-label">Supplied score</div>
          <div className="metric-value">
            {analysis.score !== null && analysis.score !== undefined ? analysis.score : '—'}
          </div>
          <div className="metric-meta">
            {analysis.bureau} · {formatDate(analysis.reportDate)}
          </div>
        </div>

        <div className="card card-compact">
          <div className="metric-label">Known utilization</div>
          <div className="metric-value">
            {util.aggregateUtilizationPercent !== null ? `${util.aggregateUtilizationPercent}%` : '—'}
          </div>
          <div className="metric-meta">
            {util.isPartial
              ? `partial · ${util.includedCardCount}/${util.totalActiveCardCount} cards`
              : `${util.includedCardCount} card(s) included`}
          </div>
        </div>

        <div className="card card-compact">
          <div className="metric-label">Open cases</div>
          <div className="metric-value">{caseSummary.openCount}</div>
          <div className="metric-meta">
            {caseSummary.confirmedCount} verified, {caseSummary.unresolvedCount} unresolved
          </div>
        </div>

        <div className="card card-compact">
          <div className="metric-label">Data completeness</div>
          <div className="metric-value">{analysis.completeness.percent}%</div>
          <div className="metric-meta">{analysis.completeness.label}</div>
        </div>
      </div>

      {/* Asymmetric focal row: Highest-priority case + Verification rail */}
      <div className="grid-asymmetric">
        <div className="card stack">
          <div className="row-between">
            <h2>Highest-priority case</h2>
            {topCase && (
              <Badge tone={severityMeta(topCase.severity).tone}>
                {severityMeta(topCase.severity).label}
              </Badge>
            )}
          </div>
          {topCase ? (
            <>
              <div style={{ fontWeight: 500, fontSize: 16, color: 'var(--text-primary)' }}>
                {topCase.title}
              </div>
              <p>{topCase.description}</p>
              <div className="row-between" style={{ marginTop: 4 }}>
                <Badge tone={statusMeta(topCase.status).tone}>
                  {statusMeta(topCase.status).label}
                </Badge>
                <Link to={`/cases/${topCase.id}`} className="btn btn-primary btn-sm">
                  View case
                  <ArrowRight size={16} strokeWidth={1.5} />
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
            <h2>Latest verification</h2>
            <Link to="/progress" style={{ fontSize: 13, fontWeight: 500 }}>
              View log
            </Link>
          </div>
          {latestVerification ? (
            <div className="stack-sm">
              <div className="row" style={{ gap: 8 }}>
                <span
                  className={`trail-node ${
                    latestVerification.verification_status === 'confirmed'
                      ? 'trail-node-solid'
                      : latestVerification.verification_status === 'unresolved'
                        ? 'trail-node-danger'
                        : 'trail-node-hollow'
                  }`}
                />
                <Badge tone={statusMeta(latestVerification.verification_status).tone}>
                  {statusMeta(latestVerification.verification_status).label}
                </Badge>
              </div>
              <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                {latestVerification.case_title}
              </div>
              <p style={{ fontSize: 13 }}>{latestVerification.evidence_summary}</p>
              <div className="meta-text">
                {latestVerification.newer_bureau} · {formatDate(latestVerification.newer_report_date)}
              </div>
            </div>
          ) : (
            <p>
              No report comparisons run yet. After recording an action, add a newer snapshot to
              verify whether entries changed.
            </p>
          )}
        </div>
      </div>

      {/* Card Utilization Ledger */}
      <div className="card stack">
        <div className="row-between">
          <div>
            <h2>Credit card utilization</h2>
            <p className="field-hint" style={{ marginTop: 4 }}>
              {util.guidelineNote}
            </p>
          </div>
          {util.isPartial && <Badge tone="warning">Partial calculation</Badge>}
        </div>

        {util.cards.length === 0 ? (
          <p>No active credit cards found in this snapshot.</p>
        ) : (
          <div className="stack" style={{ gap: 12 }}>
            {util.cards.map((card, idx) => (
              <div
                key={card.id ?? idx}
                style={{
                  padding: 16,
                  borderRadius: 'var(--radius-control)',
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-canvas)',
                }}
              >
                <div className="row-between" style={{ marginBottom: 8 }}>
                  <div className="row" style={{ gap: 8 }}>
                    <span style={{ fontWeight: 500 }}>{card.lenderName}</span>
                    {card.externalReference && (
                      <span className="meta-text">{card.externalReference}</span>
                    )}
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    {card.isOverLimit && <Badge tone="danger">Over limit</Badge>}
                    {!card.includedInAggregate && <Badge tone="warning">Excluded</Badge>}
                    <span className="mono" style={{ fontWeight: 500, fontSize: 14 }}>
                      {card.utilizationPercent !== null ? `${card.utilizationPercent}%` : '—'}
                    </span>
                  </div>
                </div>
                <UtilizationBar percent={card.utilizationPercent} threshold={util.thresholdPercent} />
                <div className="row-between meta-text" style={{ marginTop: 8 }}>
                  <span>
                    {formatINRFromPaise(card.outstandingBalancePaise)} /{' '}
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
          <p className="field-hint" style={{ marginTop: 4 }}>
            Separates what your supplied report establishes, what deterministic rules infer, and
            what remains unknown
          </p>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Factor</th>
                <th>Established (supplied)</th>
                <th>Inferred (rule check)</th>
                <th>Unknown / unverified</th>
              </tr>
            </thead>
            <tbody>
              {factors.map((f) => (
                <tr key={f.key}>
                  <td style={{ fontWeight: 500, minWidth: 160 }}>{f.title}</td>
                  <td>{f.established}</td>
                  <td>{f.inferred}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{f.unknown}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Alert tone="info" title="About credit bureaus and reporting cycles">
        {analysis.bureauExplanation} {overview?.reportingRegulation?.caveat}
      </Alert>
    </div>
  );
}

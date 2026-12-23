import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock, ListChecks } from 'lucide-react';
import { api } from '../services/api.js';
import { Alert, Badge, EmptyState, LoadingState } from '../components/UIPrimitives.jsx';
import { formatDate, severityMeta, statusMeta } from '../utils/format.js';

export function PlanPage() {
  const [cases, setCases] = useState([]);
  const [note, setNote] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCases = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.listCases({
        status: statusFilter || undefined,
        severity: severityFilter || undefined,
      });
      setCases(res.data.cases || []);
      setNote(res.data.prioritizationNote || '');
    } catch (err) {
      setError(err.message || 'Could not load improvement plan');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCases();
  }, [statusFilter, severityFilter]);

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1>Prioritized improvement plan</h1>
          <p className="page-subtitle">
            {note ||
              'Deterministic rule-based cases ordered by urgency and severity. Workflow order only, not a bureau scoring formula'}
          </p>
        </div>
        <div className="row">
          <select
            className="select"
            aria-label="Filter by status"
            style={{ width: 'auto', minWidth: 180 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="open">Open</option>
            <option value="action_planned">Action planned</option>
            <option value="action_reported_complete">Action reported complete</option>
            <option value="awaiting_report">Awaiting newer report</option>
            <option value="confirmed">Confirmed in newer report</option>
            <option value="unresolved">Still present in newer report</option>
            <option value="needs_manual_review">Needs manual review</option>
          </select>

          <select
            className="select"
            aria-label="Filter by severity"
            style={{ width: 'auto', minWidth: 140 }}
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
          >
            <option value="">All severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
            <option value="info">Info</option>
          </select>
        </div>
      </div>

      {error && <Alert tone="danger">{error}</Alert>}

      {loading ? (
        <LoadingState label="Loading prioritized cases" />
      ) : cases.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="No matching cases"
          description={
            statusFilter || severityFilter
              ? 'Clear filters to view all cases'
              : 'Add a credit report snapshot on the Report review page to run the deterministic diagnosis engine.'
          }
          action={
            !statusFilter &&
            !severityFilter && (
              <Link to="/reports" className="btn btn-primary btn-sm">
                Open report review
              </Link>
            )
          }
        />
      ) : (
        <div className="stack">
          {cases.map((item, idx) => {
            const sev = severityMeta(item.severity);
            const st = statusMeta(item.status);
            const nodeClass =
              item.status === 'confirmed'
                ? 'trail-node-solid'
                : item.status === 'unresolved'
                  ? 'trail-node-danger'
                  : item.status === 'awaiting_report' || item.status === 'action_reported_complete'
                    ? 'trail-node-warning'
                    : 'trail-node-hollow';
            return (
              <article key={item.id} className="case-card">
                <div className="row-between">
                  <div className="row" style={{ gap: 8 }}>
                    <span className={`trail-node ${nodeClass}`} />
                    <span className="meta-text">#{String(idx + 1).padStart(2, '0')}</span>
                    <Badge tone={sev.tone}>{sev.label}</Badge>
                    <Badge tone={st.tone}>{st.label}</Badge>
                    {item.data_source === 'demo' && (
                      <span className="meta-text">demo</span>
                    )}
                  </div>
                  <span className="meta-text">
                    Band {item.priority_rank} · {item.priority_explanation?.bandLabel}
                  </span>
                </div>

                <div>
                  <h3 style={{ fontSize: 16 }}>{item.title}</h3>
                  <p style={{ marginTop: 4 }}>{item.description}</p>
                </div>

                <div
                  style={{
                    background: 'var(--bg-subtle)',
                    borderRadius: 'var(--radius-control)',
                    padding: '12px 16px',
                    fontSize: 13,
                    color: 'var(--text-primary)',
                  }}
                >
                  <span style={{ fontWeight: 500 }}>Next step: </span>
                  {item.recommended_action}
                </div>

                <div className="row-between">
                  <div className="row meta-text" style={{ gap: 16 }}>
                    <span>Confidence: {item.confidence}</span>
                    {item.suggested_recheck_date && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <CalendarClock size={16} strokeWidth={1.5} />
                        Est. re-check {formatDate(item.suggested_recheck_date)}
                      </span>
                    )}
                  </div>
                  <Link to={`/cases/${item.id}`} className="btn btn-secondary btn-sm">
                    View case
                    <ArrowRight size={16} strokeWidth={1.5} />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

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
      setError(err.message || 'Could not load improvement plan.');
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
          <h1>Prioritized Improvement Plan</h1>
          <p className="page-subtitle">
            {note ||
              'Deterministic rule-based cases ordered by urgency and severity. This is a workflow order, not a bureau scoring formula.'}
          </p>
        </div>
        <div className="row">
          <select
            className="select"
            aria-label="Filter by status"
            style={{ width: 'auto', minWidth: 170 }}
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
        <LoadingState label="Loading prioritized cases..." />
      ) : cases.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="No matching cases"
          description={
            statusFilter || severityFilter
              ? 'Try clearing your filters to view all cases.'
              : 'Add a credit report snapshot on the Report Review page to run the deterministic diagnosis engine.'
          }
          action={
            !statusFilter &&
            !severityFilter && (
              <Link to="/reports" className="btn btn-primary btn-sm">
                Go to Report Review
              </Link>
            )
          }
        />
      ) : (
        <div className="stack">
          {cases.map((item, idx) => {
            const sev = severityMeta(item.severity);
            const st = statusMeta(item.status);
            return (
              <article key={item.id} className="case-card">
                <div className="row-between">
                  <div className="row">
                    <span
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontWeight: 700,
                        fontSize: 12,
                        color: 'var(--text-muted)',
                      }}
                    >
                      #{idx + 1}
                    </span>
                    <Badge tone={sev.tone}>{sev.label}</Badge>
                    <Badge tone={st.tone}>{st.label}</Badge>
                    {item.data_source === 'demo' && <Badge tone="warning">Demo data</Badge>}
                  </div>
                  <span className="field-hint">
                    Band {item.priority_rank}: {item.priority_explanation?.bandLabel}
                  </span>
                </div>

                <div>
                  <h3 style={{ fontSize: '1.05rem' }}>{item.title}</h3>
                  <p style={{ marginTop: 4 }}>{item.description}</p>
                </div>

                <div
                  style={{
                    background: 'var(--bg-subtle)',
                    borderRadius: 8,
                    padding: '10px 12px',
                    fontSize: 13,
                  }}
                >
                  <strong>Recommended next step:</strong> {item.recommended_action}
                </div>

                <div className="row-between">
                  <div className="row field-hint">
                    <span>Confidence: {item.confidence}</span>
                    {item.suggested_recheck_date && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <CalendarClock size={13} />
                        Est. re-check: {formatDate(item.suggested_recheck_date)}
                      </span>
                    )}
                  </div>
                  <Link to={`/cases/${item.id}`} className="btn btn-primary btn-sm">
                    View details & track
                    <ArrowRight size={14} />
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

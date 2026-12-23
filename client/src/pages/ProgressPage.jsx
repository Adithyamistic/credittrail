import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GitCompareArrows } from 'lucide-react';
import { api } from '../services/api.js';
import { Alert, Badge, EmptyState, LoadingState } from '../components/UIPrimitives.jsx';
import { formatDate, formatINRFromPaise, statusMeta } from '../utils/format.js';

export function ProgressPage() {
  const [snapshots, setSnapshots] = useState([]);
  const [verifications, setVerifications] = useState([]);
  const [prevId, setPrevId] = useState('');
  const [nextId, setNextId] = useState('');
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);
  const [comparing, setComparing] = useState(false);
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [snapRes, verRes] = await Promise.all([api.listSnapshots(), api.listVerifications()]);
      const list = snapRes.data.snapshots || [];
      setSnapshots(list);
      setVerifications(verRes.data.verifications || []);
      if (list.length >= 2) {
        setNextId((curr) => curr || String(list[0].id));
        setPrevId((curr) => curr || String(list[1].id));
      }
    } catch (err) {
      setError(err.message || 'Could not load snapshots');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCompare = async (e) => {
    e.preventDefault();
    setError('');
    setComparing(true);
    try {
      const res = await api.compareSnapshot(Number(nextId), {
        previousSnapshotId: Number(prevId),
        applyToCases: true,
      });
      setComparison(res.data.comparison);
      const verRes = await api.listVerifications();
      setVerifications(verRes.data.verifications || []);
    } catch (err) {
      setError(err.message || 'Comparison failed');
    } finally {
      setComparing(false);
    }
  };

  if (loading) return <LoadingState label="Loading snapshots and verifications" />;

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1>Progress & verification</h1>
          <p className="page-subtitle">
            Compare an earlier snapshot with a newer snapshot to verify which issues actually
            changed — never rely on self-reported checkboxes alone
          </p>
        </div>
      </div>

      {error && <Alert tone="danger">{error}</Alert>}

      {snapshots.length < 2 ? (
        <EmptyState
          icon={GitCompareArrows}
          title="Need at least two snapshots"
          description="Add a newer credit report snapshot on the Report review page (or load Priya's fictional demo, which includes two snapshots) to run side-by-side verification."
          action={
            <Link to="/reports" className="btn btn-primary btn-sm">
              Open report review
            </Link>
          }
        />
      ) : (
        <form onSubmit={handleCompare} className="card stack">
          <h2>Compare two report snapshots</h2>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="prev-snap">Earlier (baseline) snapshot</label>
              <select
                id="prev-snap"
                className="select"
                value={prevId}
                onChange={(e) => setPrevId(e.target.value)}
              >
                {snapshots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.bureau} · {formatDate(s.report_date)} (score {s.score ?? 'N/A'})
                    {s.data_source === 'demo' ? ' [demo]' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="next-snap">Newer (verification) snapshot</label>
              <select
                id="next-snap"
                className="select"
                value={nextId}
                onChange={(e) => setNextId(e.target.value)}
              >
                {snapshots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.bureau} · {formatDate(s.report_date)} (score {s.score ?? 'N/A'})
                    {s.data_source === 'demo' ? ' [demo]' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <button type="submit" className="btn btn-primary" disabled={comparing}>
              <GitCompareArrows size={16} strokeWidth={1.5} />
              {comparing ? 'Comparing' : 'Compare snapshots'}
            </button>
          </div>
        </form>
      )}

      {comparison && (
        <div className="stack-lg">
          {comparison.bureauWarning && <Alert tone="warning">{comparison.bureauWarning}</Alert>}

          <Alert tone="info" title="Evidence transparency">
            {comparison.scoreNote} {comparison.evidenceNote}
          </Alert>

          <div className="card stack">
            <h2>Account-by-account changes</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Balance change</th>
                    <th>Utilization</th>
                    <th>Status</th>
                    <th>Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.accountDiffs.map((diff, idx) => (
                    <tr key={idx}>
                      <td>
                        <div style={{ fontWeight: 500 }}>{diff.lenderName}</div>
                        {diff.externalReference && (
                          <div className="meta-text">{diff.externalReference}</div>
                        )}
                        {diff.ambiguous && <Badge tone="warning">Cautious match</Badge>}
                      </td>
                      <td className="mono">
                        {formatINRFromPaise(diff.previousBalancePaise)} →{' '}
                        {formatINRFromPaise(diff.newerBalancePaise)}
                      </td>
                      <td className="mono">
                        {diff.previousUtilization !== null || diff.newerUtilization !== null
                          ? `${diff.previousUtilization ?? '—'}% → ${diff.newerUtilization ?? '—'}%`
                          : '—'}
                      </td>
                      <td>
                        {diff.previousStatus || '—'} → <strong>{diff.newerStatus || '—'}</strong>
                      </td>
                      <td style={{ whiteSpace: 'normal', wordBreak: 'break-word' }}>
                        {diff.summary}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card stack">
            <h2>Case verification results</h2>
            <div className="stack">
              {comparison.caseEvaluations.map((ev) => {
                const st = statusMeta(ev.verificationStatus);
                const nodeClass =
                  ev.verificationStatus === 'confirmed'
                    ? 'trail-node-solid'
                    : ev.verificationStatus === 'unresolved'
                      ? 'trail-node-danger'
                      : 'trail-node-hollow';
                return (
                  <div
                    key={ev.caseId}
                    className="case-card"
                    style={{ background: 'var(--bg-canvas)' }}
                  >
                    <div className="row-between">
                      <span className="row" style={{ gap: 8 }}>
                        <span className={`trail-node ${nodeClass}`} />
                        <span style={{ fontWeight: 500 }}>{ev.title}</span>
                      </span>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </div>
                    <p>{ev.evidenceSummary}</p>
                    <div>
                      <Link to={`/cases/${ev.caseId}`} className="btn btn-secondary btn-sm">
                        View case
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className="card stack">
        <div className="row-between">
          <h2>Saved verification log</h2>
          <span className="meta-text">{verifications.length} entries</span>
        </div>
        {verifications.length === 0 ? (
          <p>No verification comparisons saved yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style={{ width: '24%' }}>Case</th>
                  <th style={{ width: '16%' }}>Outcome</th>
                  <th style={{ width: '20%' }}>Reports compared</th>
                  <th>Evidence summary</th>
                </tr>
              </thead>
              <tbody>
                {verifications.map((v) => {
                  const st = statusMeta(v.verification_status);
                  return (
                    <tr key={v.id}>
                      <td style={{ fontWeight: 500 }}>
                        <Link to={`/cases/${v.case_id}`}>{v.case_title}</Link>
                      </td>
                      <td>
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </td>
                      <td className="meta-text">
                        {v.previous_report_date ? formatDate(v.previous_report_date) : '—'} →{' '}
                        {formatDate(v.newer_report_date)}
                        <div>{v.newer_bureau}</div>
                      </td>
                      <td style={{ whiteSpace: 'normal', wordBreak: 'break-word' }}>
                        {v.evidence_summary}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

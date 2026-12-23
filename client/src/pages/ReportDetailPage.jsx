import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, GitCompareArrows } from 'lucide-react';
import { api } from '../services/api.js';
import { Alert, Badge, LoadingState } from '../components/UIPrimitives.jsx';
import { formatDate, formatINRFromPaise, humanizeLabel } from '../utils/format.js';

export function ReportDetailPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    api
      .getSnapshot(id)
      .then((res) => setData(res.data))
      .catch((err) => setError(err.message || 'Could not load snapshot'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <LoadingState label="Loading snapshot" />;
  if (error) return <Alert tone="danger">{error}</Alert>;

  const { snapshot, analysis } = data;

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <Link to="/reports" className="btn btn-ghost btn-sm" style={{ paddingLeft: 0 }}>
            <ArrowLeft size={16} strokeWidth={1.5} /> Back to reports
          </Link>
          <div className="row" style={{ marginTop: 8, gap: 12 }}>
            <h1>
              {snapshot.bureau} — {formatDate(snapshot.report_date)}
            </h1>
            <span className="meta-text">
              {snapshot.data_source === 'demo' ? 'fictional demo' : 'manual entry'}
            </span>
          </div>
          {snapshot.remarks && <p className="page-subtitle">{snapshot.remarks}</p>}
        </div>
        <Link to="/progress" className="btn btn-primary btn-sm">
          <GitCompareArrows size={16} strokeWidth={1.5} /> Compare snapshots
        </Link>
      </div>

      <div className="grid-4">
        <div className="card card-compact">
          <div className="metric-label">Score</div>
          <div className="metric-value">{snapshot.score ?? '—'}</div>
          <div className="metric-meta">{humanizeLabel(snapshot.score_source)}</div>
        </div>
        <div className="card card-compact">
          <div className="metric-label">Known balance</div>
          <div className="metric-value">
            {formatINRFromPaise(analysis.totals.totalKnownBalancePaise)}
          </div>
          <div className="metric-meta">
            {analysis.totals.isBalancePartial ? 'partial data' : 'active accounts'}
          </div>
        </div>
        <div className="card card-compact">
          <div className="metric-label">Accounts</div>
          <div className="metric-value">{analysis.totals.accountCount}</div>
          <div className="metric-meta">
            {analysis.totals.creditCardCount} cards · {analysis.totals.loanCount} loans
          </div>
        </div>
        <div className="card card-compact">
          <div className="metric-label">Completeness</div>
          <div className="metric-value">{analysis.completeness.percent}%</div>
          <div className="metric-meta">{analysis.completeness.label}</div>
        </div>
      </div>

      <div className="card stack">
        <div className="row-between">
          <h2>Accounts</h2>
          <span className="meta-text">{snapshot.accounts.length} rows</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Lender / ref</th>
                <th>Type</th>
                <th>Status</th>
                <th>Balance</th>
                <th>Limit</th>
                <th>Overdue</th>
                <th>History</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.accounts.map((acc) => (
                <tr key={acc.id}>
                  <td>
                    <div style={{ fontWeight: 500 }}>{acc.lender_name}</div>
                    {acc.external_reference && (
                      <div className="meta-text">{acc.external_reference}</div>
                    )}
                    {(acc.user_marked_closed || acc.user_marked_not_mine) && (
                      <div className="row" style={{ marginTop: 4 }}>
                        {acc.user_marked_closed && (
                          <Badge tone="warning">Flagged closed</Badge>
                        )}
                        {acc.user_marked_not_mine && (
                          <Badge tone="danger">Flagged not mine</Badge>
                        )}
                      </div>
                    )}
                  </td>
                  <td>{humanizeLabel(acc.account_type)}</td>
                  <td>
                    <Badge
                      tone={
                        acc.account_status === 'overdue'
                          ? 'danger'
                          : acc.account_status === 'closed'
                            ? 'neutral'
                            : 'info'
                      }
                    >
                      {humanizeLabel(acc.account_status)}
                    </Badge>
                  </td>
                  <td className="mono">{formatINRFromPaise(acc.outstanding_balance_paise)}</td>
                  <td className="mono">{formatINRFromPaise(acc.credit_limit_paise)}</td>
                  <td className="mono">{formatINRFromPaise(acc.overdue_amount_paise)}</td>
                  <td className="meta-text">{acc.payment_history || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card stack">
        <div className="row-between">
          <h2>Enquiries</h2>
          <span className="meta-text">{snapshot.enquiries.length} rows</span>
        </div>
        {snapshot.enquiries.length === 0 ? (
          <p>No enquiries entered in this snapshot.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Lender</th>
                  <th>Type</th>
                  <th>Recognition</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.enquiries.map((enq) => (
                  <tr key={enq.id}>
                    <td className="mono">{formatDate(enq.enquiry_date)}</td>
                    <td style={{ fontWeight: 500 }}>{enq.lender_name || 'Unnamed lender'}</td>
                    <td>{humanizeLabel(enq.enquiry_type)}</td>
                    <td>
                      <Badge tone={enq.recognition_status === 'unrecognized' ? 'danger' : 'neutral'}>
                        {humanizeLabel(enq.recognition_status)}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

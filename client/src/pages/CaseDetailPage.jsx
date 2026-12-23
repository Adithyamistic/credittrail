import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarClock, ClipboardPlus, Scale } from 'lucide-react';
import { api } from '../services/api.js';
import { Alert, Badge, LoadingState, Modal } from '../components/UIPrimitives.jsx';
import { formatDate, humanizeLabel, severityMeta, statusMeta } from '../utils/format.js';

export function CaseDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [item, setItem] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [showDisputeModal, setShowDisputeModal] = useState(false);

  const [actionForm, setActionForm] = useState({
    actionType: 'payment_recorded',
    description: '',
    actionDate: new Date().toISOString().slice(0, 10),
    status: 'reported_complete',
    notes: '',
  });

  const [disputeForm, setDisputeForm] = useState({
    bureau: 'CIBIL',
    lenderName: '',
    disputeType: 'incorrect_account_status',
    filedDate: new Date().toISOString().slice(0, 10),
    referenceNumber: '',
    resolutionNotes: '',
  });

  const loadCase = async () => {
    setLoading(true);
    setError('');
    try {
      const [caseRes, histRes] = await Promise.all([api.getCase(id), api.getCaseHistory(id)]);
      const loaded = caseRes.data.case;
      setItem(loaded);
      setHistory(histRes.data.events || []);
      setDisputeForm((f) => ({
        ...f,
        lenderName: loaded.linked_lender_name || '',
        disputeType:
          loaded.rule_code === 'R6_CLOSED_STILL_ACTIVE'
            ? 'closed_account_active'
            : loaded.rule_code === 'R4_NOT_MINE'
              ? 'account_not_recognized'
              : loaded.rule_code === 'R5_DUPLICATE_ACCOUNT'
                ? 'duplicate_account'
                : loaded.rule_code === 'R3_UNRECOGNIZED_ENQUIRY'
                  ? 'unrecognized_enquiry'
                  : 'incorrect_account_status',
      }));
    } catch (err) {
      setError(err.message || 'Could not load case');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCase();
  }, [id]);

  const handleLogAction = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const res = await api.addCaseAction(id, actionForm);
      setNotice(
        `${res.data.verificationNotice}${
          res.data.estimatedRecheck
            ? ` Suggested re-check: ${formatDate(res.data.estimatedRecheck.suggestedRecheckDate)}.`
            : ''
        }`
      );
      setActionForm({
        actionType: 'note',
        description: '',
        actionDate: new Date().toISOString().slice(0, 10),
        status: 'recorded',
        notes: '',
      });
      await loadCase();
    } catch (err) {
      setError(err.message || 'Could not record action');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateDispute = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.createDispute({
        caseId: Number(id),
        ...disputeForm,
      });
      setShowDisputeModal(false);
      navigate('/disputes');
    } catch (err) {
      setError(err.message || 'Could not create dispute');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading case details" />;
  if (error && !item) return <Alert tone="danger">{error}</Alert>;

  const sev = severityMeta(item.severity);
  const st = statusMeta(item.status);

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <Link to="/plan" className="btn btn-ghost btn-sm" style={{ paddingLeft: 0 }}>
            <ArrowLeft size={16} strokeWidth={1.5} /> Back to improvement plan
          </Link>
          <div className="row" style={{ marginTop: 8, marginBottom: 8, gap: 8 }}>
            <Badge tone={sev.tone}>{sev.label}</Badge>
            <Badge tone={st.tone}>{st.label}</Badge>
            <span className="meta-text">Confidence: {item.confidence}</span>
            {item.data_source === 'demo' && (
              <span className="meta-text">· fictional demo</span>
            )}
          </div>
          <h1>{item.title}</h1>
          <p className="page-subtitle">{item.description}</p>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setShowDisputeModal(true)}
        >
          <Scale size={16} strokeWidth={1.5} /> Log dispute
        </button>
      </div>

      {error && <Alert tone="danger">{error}</Alert>}
      {notice && (
        <Alert tone="warning" title="Proof, not checkboxes">
          {notice}
        </Alert>
      )}

      <div className="grid-asymmetric">
        <div className="card stack">
          <div>
            <h3>Why it matters</h3>
            <p style={{ marginTop: 4 }}>{item.why_it_matters}</p>
          </div>

          <hr className="divider" />

          <div>
            <h3>Recommended next steps</h3>
            <p style={{ marginTop: 4 }}>{item.recommended_action}</p>
          </div>

          <hr className="divider" />

          <div>
            <h3>Limitations and caveats</h3>
            <p className="field-hint" style={{ marginTop: 4 }}>
              {item.limitations}
            </p>
          </div>

          {item.suggested_recheck_date && (
            <Alert tone="info" title={`Estimated re-check: ${formatDate(item.suggested_recheck_date)}`}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <CalendarClock size={16} strokeWidth={1.5} />
                {item.recheck_basis}
              </span>
            </Alert>
          )}
        </div>

        <div className="card stack">
          <div>
            <h3>Record an action or note</h3>
            <p className="field-hint" style={{ marginTop: 4 }}>
              Recording an action does not mark this case confirmed. Only comparing a newer report
              snapshot verifies a change
            </p>
          </div>

          <form onSubmit={handleLogAction} className="stack">
            <div className="form-grid">
              <div className="field">
                <label htmlFor="action-type">Action type</label>
                <select
                  id="action-type"
                  className="select"
                  value={actionForm.actionType}
                  onChange={(e) => setActionForm({ ...actionForm, actionType: e.target.value })}
                >
                  <option value="planned">Action planned</option>
                  <option value="started">Action started</option>
                  <option value="payment_recorded">Payment recorded</option>
                  <option value="contacted_lender">Contacted lender / bureau</option>
                  <option value="verified_documents">Verified documents / NOC</option>
                  <option value="completed_reported">Action reported complete</option>
                  <option value="note">Note only</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="action-date">Date</label>
                <input
                  id="action-date"
                  className="input mono"
                  type="date"
                  required
                  value={actionForm.actionDate}
                  onChange={(e) => setActionForm({ ...actionForm, actionDate: e.target.value })}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="action-desc">Summary</label>
              <input
                id="action-desc"
                className="input"
                required
                minLength={3}
                placeholder="Paid ₹35,000 toward card balance"
                value={actionForm.description}
                onChange={(e) => setActionForm({ ...actionForm, description: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="action-notes">Notes</label>
              <textarea
                id="action-notes"
                className="textarea"
                placeholder="Ticket number, NOC ref, or reminder (no credentials)"
                value={actionForm.notes}
                onChange={(e) => setActionForm({ ...actionForm, notes: e.target.value })}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              <ClipboardPlus size={16} strokeWidth={1.5} />
              {saving ? 'Recording' : 'Record action'}
            </button>
          </form>
        </div>
      </div>

      {/* Evidence from supplied report */}
      <div className="card stack">
        <h2>Supporting report evidence</h2>
        {item.evidence?.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Field</th>
                  <th>Value</th>
                  <th>Explanation</th>
                </tr>
              </thead>
              <tbody>
                {item.evidence.map((ev) => (
                  <tr key={ev.id}>
                    <td style={{ fontWeight: 500 }}>{humanizeLabel(ev.field_name)}</td>
                    <td className="mono">{ev.current_value || '—'}</td>
                    <td>{ev.explanation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No structured evidence rows attached.</p>
        )}
      </div>

      {/* Signature Trail-Rail History */}
      <div className="card stack">
        <div className="row-between">
          <div>
            <h2>Case history: user actions vs. report verifications</h2>
            <div className="row meta-text" style={{ marginTop: 4, gap: 16 }}>
              <span className="row" style={{ gap: 6 }}>
                <span className="trail-node trail-node-hollow" /> User-reported
              </span>
              <span className="row" style={{ gap: 6 }}>
                <span className="trail-node trail-node-solid" /> Report-verified
              </span>
            </div>
          </div>
          <Link to="/progress" className="btn btn-secondary btn-sm">
            Compare newer report
          </Link>
        </div>

        <div className="timeline">
          {history.map((ev, idx) => {
            const isVerified = ev.type === 'report_verification';
            const nodeClass = isVerified
              ? ev.status === 'confirmed'
                ? 'trail-node-solid'
                : 'trail-node-danger'
              : 'trail-node-hollow';

            return (
              <div key={idx} className="timeline-item">
                <div className="timeline-dot-wrap">
                  <span className={`trail-node ${nodeClass}`} />
                </div>
                <div style={{ flex: 1 }}>
                  <div className="row" style={{ gap: 8 }}>
                    <span style={{ fontWeight: 500, fontSize: 14 }}>{ev.title}</span>
                    <span className="meta-text">{formatDate(ev.timestamp)}</span>
                    <Badge
                      tone={
                        isVerified
                          ? ev.status === 'confirmed'
                            ? 'confirmed'
                            : 'danger'
                          : 'neutral'
                      }
                    >
                      {isVerified
                        ? 'Report evidence'
                        : ev.type === 'user_action'
                          ? 'User-reported'
                          : 'System'}
                    </Badge>
                  </div>
                  <p style={{ marginTop: 4 }}>{ev.description}</p>
                  {ev.notes && (
                    <div className="field-hint" style={{ marginTop: 4 }}>
                      {ev.notes}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {showDisputeModal && (
        <Modal title="Log a dispute for this case" onClose={() => setShowDisputeModal(false)}>
          <form onSubmit={handleCreateDispute} className="stack">
            <p className="field-hint">
              Tracking aid referencing RBI/2023-24/72 (30-calendar-day timeline). Not legal advice
            </p>
            <div className="form-grid">
              <div className="field">
                <label>Bureau / channel</label>
                <select
                  className="select"
                  value={disputeForm.bureau}
                  onChange={(e) => setDisputeForm({ ...disputeForm, bureau: e.target.value })}
                >
                  <option value="CIBIL">CIBIL</option>
                  <option value="Experian">Experian</option>
                  <option value="Equifax">Equifax</option>
                  <option value="CRIF High Mark">CRIF High Mark</option>
                  <option value="Lender">Lender directly</option>
                </select>
              </div>
              <div className="field">
                <label>Dispute type</label>
                <select
                  className="select"
                  value={disputeForm.disputeType}
                  onChange={(e) => setDisputeForm({ ...disputeForm, disputeType: e.target.value })}
                >
                  <option value="closed_account_active">Closed account still active</option>
                  <option value="account_not_recognized">Account not recognized</option>
                  <option value="incorrect_balance">Incorrect outstanding balance</option>
                  <option value="incorrect_account_status">Incorrect account status</option>
                  <option value="duplicate_account">Duplicate account</option>
                  <option value="incorrect_ownership">Incorrect ownership</option>
                  <option value="incorrect_payment_history">Incorrect payment history</option>
                  <option value="unrecognized_enquiry">Unrecognized enquiry</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="field">
                <label>Lender name</label>
                <input
                  className="input"
                  value={disputeForm.lenderName}
                  onChange={(e) => setDisputeForm({ ...disputeForm, lenderName: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Filing date</label>
                <input
                  className="input mono"
                  type="date"
                  value={disputeForm.filedDate}
                  onChange={(e) => setDisputeForm({ ...disputeForm, filedDate: e.target.value })}
                />
              </div>
            </div>
            <div className="field">
              <label>Reference number</label>
              <input
                className="input mono"
                placeholder="CIBIL-2026-XXXXX"
                value={disputeForm.referenceNumber}
                onChange={(e) => setDisputeForm({ ...disputeForm, referenceNumber: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Summary notes</label>
              <textarea
                className="textarea"
                value={disputeForm.resolutionNotes}
                onChange={(e) => setDisputeForm({ ...disputeForm, resolutionNotes: e.target.value })}
              />
            </div>
            <div className="row">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving' : 'Save dispute'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowDisputeModal(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

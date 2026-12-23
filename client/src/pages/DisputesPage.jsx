import React, { useEffect, useState } from 'react';
import { Copy, FilePlus2, FileText, Scale } from 'lucide-react';
import { api } from '../services/api.js';
import { Alert, Badge, EmptyState, LoadingState, Modal } from '../components/UIPrimitives.jsx';
import { disputeStatusMeta, formatDate, humanizeLabel } from '../utils/format.js';

export function DisputesPage() {
  const [disputes, setDisputes] = useState([]);
  const [timelineNote, setTimelineNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [letterModal, setLetterModal] = useState(null);
  const [copied, setCopied] = useState(false);

  const [form, setForm] = useState({
    bureau: 'CIBIL',
    lenderName: '',
    disputeType: 'closed_account_active',
    filedDate: new Date().toISOString().slice(0, 10),
    referenceNumber: '',
    status: 'filed',
    resolutionNotes: '',
  });

  const loadDisputes = async () => {
    setLoading(true);
    try {
      const res = await api.listDisputes();
      setDisputes(res.data.disputes || []);
      setTimelineNote(res.data.timelineNote || '');
    } catch (err) {
      setError(err.message || 'Could not load disputes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDisputes();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.createDispute(form);
      setShowCreate(false);
      await loadDisputes();
    } catch (err) {
      setError(err.message || 'Could not create dispute');
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await api.updateDispute(id, { status });
      await loadDisputes();
    } catch (err) {
      setError(err.message || 'Could not update dispute status');
    }
  };

  const handleOpenLetter = async (id) => {
    try {
      const res = await api.getDisputeLetter(id);
      setCopied(false);
      setLetterModal(res.data.letter);
    } catch (err) {
      setError(err.message || 'Could not generate dispute letter');
    }
  };

  const handleCopy = async () => {
    if (!letterModal) return;
    await navigator.clipboard.writeText(letterModal);
    setCopied(true);
  };

  if (loading) return <LoadingState label="Loading dispute tracker" />;

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1>Dispute tracker</h1>
          <p className="page-subtitle">
            Track bureau or lender correction requests, reference numbers, and the 30-calendar-day
            RBI informational tracking window
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => setShowCreate(true)}
        >
          <FilePlus2 size={16} strokeWidth={1.5} /> Log dispute
        </button>
      </div>

      {timelineNote && <Alert tone="info">{timelineNote}</Alert>}
      {error && <Alert tone="danger">{error}</Alert>}

      {disputes.length === 0 ? (
        <EmptyState
          icon={Scale}
          title="No disputes logged"
          description="If a report entry appears inaccurate after verifying against lender records, log it here to track complaint dates and draft a verification letter."
        />
      ) : (
        <div className="stack">
          {disputes.map((d) => {
            const meta = disputeStatusMeta(d.status);
            return (
              <div key={d.id} className="card stack">
                <div className="row-between">
                  <div className="row" style={{ gap: 8 }}>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                    <span className="meta-text">{d.bureau}</span>
                    {d.data_source === 'demo' && <span className="meta-text">demo</span>}
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    <select
                      className="select"
                      aria-label={`Update status for dispute ${d.id}`}
                      style={{ width: 'auto', height: 32, minHeight: 32, padding: '0 10px', fontSize: 13 }}
                      value={d.status}
                      onChange={(e) => handleStatusChange(d.id, e.target.value)}
                    >
                      <option value="draft">Draft</option>
                      <option value="filed">Filed</option>
                      <option value="under_review">Under review</option>
                      <option value="response_received">Response received</option>
                      <option value="resolved">Resolved</option>
                      <option value="rejected">Rejected</option>
                      <option value="escalated">Escalated</option>
                    </select>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleOpenLetter(d.id)}
                    >
                      <FileText size={16} strokeWidth={1.5} /> Draft letter
                    </button>
                  </div>
                </div>

                <div>
                  <h3>
                    {humanizeLabel(d.dispute_type)} — {d.lender_name || 'General entry'}
                  </h3>
                  <div className="meta-text" style={{ marginTop: 4 }}>
                    Filed {d.filed_date ? formatDate(d.filed_date) : 'not filed'} · Ref{' '}
                    {d.reference_number || '—'}
                  </div>
                </div>

                {d.resolution_notes && <p>{d.resolution_notes}</p>}

                {d.timeline?.hasFilingDate && (
                  <Alert
                    tone={d.timeline.isPast30Days ? 'warning' : 'info'}
                    title={`30-day tracking aid: ${
                      d.timeline.isPast30Days
                        ? `${d.timeline.daysElapsed} days elapsed (past target ${formatDate(d.timeline.targetResolutionDate)})`
                        : `${d.timeline.daysElapsed} of 30 calendar days elapsed (target ${formatDate(d.timeline.targetResolutionDate)})`
                    }`}
                  >
                    {d.timeline.note}
                  </Alert>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showCreate && (
        <Modal title="Log a new dispute" onClose={() => setShowCreate(false)}>
          <form onSubmit={handleCreate} className="stack">
            <div className="form-grid">
              <div className="field">
                <label>Bureau / channel</label>
                <select
                  className="select"
                  value={form.bureau}
                  onChange={(e) => setForm({ ...form, bureau: e.target.value })}
                >
                  <option value="CIBIL">CIBIL</option>
                  <option value="Experian">Experian</option>
                  <option value="Equifax">Equifax</option>
                  <option value="CRIF High Mark">CRIF High Mark</option>
                  <option value="Lender">Lender directly</option>
                </select>
              </div>
              <div className="field">
                <label>Issue type</label>
                <select
                  className="select"
                  value={form.disputeType}
                  onChange={(e) => setForm({ ...form, disputeType: e.target.value })}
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
                  value={form.lenderName}
                  onChange={(e) => setForm({ ...form, lenderName: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Filing date</label>
                <input
                  className="input mono"
                  type="date"
                  value={form.filedDate}
                  onChange={(e) => setForm({ ...form, filedDate: e.target.value })}
                />
              </div>
            </div>
            <div className="field">
              <label>Reference number</label>
              <input
                className="input mono"
                value={form.referenceNumber}
                onChange={(e) => setForm({ ...form, referenceNumber: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Details / response notes</label>
              <textarea
                className="textarea"
                value={form.resolutionNotes}
                onChange={(e) => setForm({ ...form, resolutionNotes: e.target.value })}
              />
            </div>
            <div className="row">
              <button type="submit" className="btn btn-primary">
                Save dispute
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowCreate(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}

      {letterModal && (
        <Modal title="Draft dispute letter template" onClose={() => setLetterModal(null)}>
          <div className="stack">
            <p className="field-hint">
              Copy and customize before sending directly to your lender or bureau. Do not include
              OTPs, passwords, CVV, or full card numbers
            </p>
            <div className="code-block">{letterModal}</div>
            <div className="row">
              <button type="button" className="btn btn-primary" onClick={handleCopy}>
                <Copy size={16} strokeWidth={1.5} /> {copied ? 'Copied' : 'Copy draft letter'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setLetterModal(null)}
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

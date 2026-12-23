import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, FilePlus2, Plus, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Alert, Badge, EmptyState, LoadingState } from '../components/UIPrimitives.jsx';
import { formatDate } from '../utils/format.js';

const EMPTY_ACCOUNT = {
  externalReference: '',
  accountType: 'credit_card',
  lenderName: '',
  ownershipStatus: 'individual',
  accountStatus: 'active',
  creditLimit: '',
  outstandingBalance: '',
  totalDue: '',
  minimumDue: '',
  overdueAmount: '',
  dueDate: '',
  openedDate: '',
  paymentHistory: '',
  userMarkedClosed: false,
  userMarkedNotMine: false,
  notes: '',
};

const EMPTY_ENQUIRY = {
  lenderName: '',
  enquiryType: 'personal_loan',
  enquiryDate: new Date().toISOString().slice(0, 10),
  recognitionStatus: 'recognized',
};

export function ReportsPage() {
  const { loadDemoData } = useAuth();
  const [snapshots, setSnapshots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState({
    bureau: 'CIBIL',
    reportDate: new Date().toISOString().slice(0, 10),
    score: '',
    remarks: '',
    accounts: [{ ...EMPTY_ACCOUNT }],
    enquiries: [],
  });

  const loadSnapshots = async () => {
    setLoading(true);
    try {
      const res = await api.listSnapshots();
      setSnapshots(res.data.snapshots || []);
    } catch (err) {
      setError(err.message || 'Could not load report snapshots.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSnapshots();
  }, []);

  const updateAccount = (index, field, value) => {
    const next = [...form.accounts];
    next[index] = { ...next[index], [field]: value };
    setForm({ ...form, accounts: next });
  };

  const updateEnquiry = (index, field, value) => {
    const next = [...form.enquiries];
    next[index] = { ...next[index], [field]: value };
    setForm({ ...form, enquiries: next });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const payload = {
        bureau: form.bureau,
        reportDate: form.reportDate,
        score: form.score === '' ? null : Number(form.score),
        remarks: form.remarks,
        accounts: form.accounts.filter((a) => a.lenderName.trim() !== ''),
        enquiries: form.enquiries.filter((q) => q.enquiryDate),
      };
      const res = await api.createSnapshot(payload);
      setSuccess(
        `Snapshot saved (${res.data.snapshot.bureau}, ${formatDate(res.data.snapshot.report_date)}). Diagnosis engine updated ${res.data.generatedCasesCount} case(s).`
      );
      setShowForm(false);
      setForm({
        bureau: 'CIBIL',
        reportDate: new Date().toISOString().slice(0, 10),
        score: '',
        remarks: '',
        accounts: [{ ...EMPTY_ACCOUNT }],
        enquiries: [],
      });
      await loadSnapshots();
    } catch (err) {
      setError(err.message || 'Could not save snapshot.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this report snapshot permanently?')) return;
    try {
      await api.deleteSnapshot(id);
      await loadSnapshots();
    } catch (err) {
      setError(err.message || 'Could not delete snapshot.');
    }
  };

  const handleLoadDemo = async () => {
    setDemoLoading(true);
    setError('');
    try {
      await loadDemoData();
      setSuccess("Loaded Priya's fictional demonstration snapshots and cases.");
      await loadSnapshots();
    } catch (err) {
      setError(err.message || 'Could not load demo profile.');
    } finally {
      setDemoLoading(false);
    }
  };

  if (loading) return <LoadingState label="Loading report snapshots..." />;

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1>Report Review & Snapshots</h1>
          <p className="page-subtitle">
            Enter a credit report snapshot manually from your bureau PDF. Never enter card numbers,
            CVV, PIN, OTP, PAN, or Aadhaar.
          </p>
        </div>
        <div className="row">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleLoadDemo}
            disabled={demoLoading}
          >
            <Sparkles size={14} />
            {demoLoading ? 'Loading...' : 'Load Priya Demo'}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShowForm((v) => !v)}
          >
            <FilePlus2 size={14} />
            {showForm ? 'Cancel entry' : 'Add report snapshot'}
          </button>
        </div>
      </div>

      {error && <Alert tone="danger">{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}

      {showForm && (
        <form onSubmit={handleSubmit} className="card stack-lg">
          <div>
            <h2>New manual report snapshot</h2>
            <p className="field-hint">
              All data entered here is marked as manually supplied by you — not a live bureau feed.
            </p>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="snap-bureau">Bureau</label>
              <select
                id="snap-bureau"
                className="select"
                value={form.bureau}
                onChange={(e) => setForm({ ...form, bureau: e.target.value })}
              >
                <option value="CIBIL">CIBIL</option>
                <option value="Experian">Experian</option>
                <option value="Equifax">Equifax</option>
                <option value="CRIF High Mark">CRIF High Mark</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="snap-date">Report date</label>
              <input
                id="snap-date"
                className="input"
                type="date"
                required
                value={form.reportDate}
                onChange={(e) => setForm({ ...form, reportDate: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="snap-score">Credit score (optional, 300–900)</label>
              <input
                id="snap-score"
                className="input"
                type="number"
                min={300}
                max={900}
                placeholder="Leave blank if unavailable"
                value={form.score}
                onChange={(e) => setForm({ ...form, score: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="snap-remarks">Remarks (optional)</label>
              <input
                id="snap-remarks"
                className="input"
                type="text"
                placeholder="e.g. Monthly check before loan application"
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              />
            </div>
          </div>

          <hr className="divider" />

          <div className="stack">
            <div className="row-between">
              <h3>Accounts ({form.accounts.length})</h3>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  setForm({ ...form, accounts: [...form.accounts, { ...EMPTY_ACCOUNT }] })
                }
              >
                <Plus size={14} /> Add account
              </button>
            </div>

            {form.accounts.map((acc, idx) => (
              <div
                key={idx}
                className="card card-compact stack"
                style={{ background: 'var(--bg-canvas)' }}
              >
                <div className="row-between">
                  <strong>Account #{idx + 1}</strong>
                  {form.accounts.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() =>
                        setForm({
                          ...form,
                          accounts: form.accounts.filter((_, i) => i !== idx),
                        })
                      }
                    >
                      <Trash2 size={14} /> Remove
                    </button>
                  )}
                </div>

                <div className="form-grid">
                  <div className="field">
                    <label>Lender name *</label>
                    <input
                      className="input"
                      required
                      placeholder="e.g. HDFC Credit Card"
                      value={acc.lenderName}
                      onChange={(e) => updateAccount(idx, 'lenderName', e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Safe reference / nickname</label>
                    <input
                      className="input"
                      placeholder="e.g. CC-1 (NO full card number)"
                      value={acc.externalReference}
                      onChange={(e) => updateAccount(idx, 'externalReference', e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Account type</label>
                    <select
                      className="select"
                      value={acc.accountType}
                      onChange={(e) => updateAccount(idx, 'accountType', e.target.value)}
                    >
                      <option value="credit_card">Credit card</option>
                      <option value="personal_loan">Personal loan</option>
                      <option value="home_loan">Home loan</option>
                      <option value="auto_loan">Auto loan</option>
                      <option value="education_loan">Education loan</option>
                      <option value="consumer_durable_loan">Consumer durable loan</option>
                      <option value="gold_loan">Gold loan</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Account status</label>
                    <select
                      className="select"
                      value={acc.accountStatus}
                      onChange={(e) => updateAccount(idx, 'accountStatus', e.target.value)}
                    >
                      <option value="active">Active</option>
                      <option value="overdue">Overdue</option>
                      <option value="closed">Closed</option>
                      <option value="settled">Settled</option>
                      <option value="written_off">Written off</option>
                      <option value="unknown">Unknown</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Outstanding balance (₹)</label>
                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Leave blank if missing"
                      value={acc.outstandingBalance}
                      onChange={(e) => updateAccount(idx, 'outstandingBalance', e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Credit limit (₹, cards only)</label>
                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Leave blank if unknown"
                      value={acc.creditLimit}
                      onChange={(e) => updateAccount(idx, 'creditLimit', e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Overdue amount (₹, if any)</label>
                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      min="0"
                      value={acc.overdueAmount}
                      onChange={(e) => updateAccount(idx, 'overdueAmount', e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Payment history string (optional)</label>
                    <input
                      className="input"
                      placeholder="e.g. 000,030,000"
                      value={acc.paymentHistory}
                      onChange={(e) => updateAccount(idx, 'paymentHistory', e.target.value)}
                    />
                  </div>
                  <div className="field field-full row" style={{ gap: 20 }}>
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={acc.userMarkedClosed}
                        onChange={(e) => updateAccount(idx, 'userMarkedClosed', e.target.checked)}
                      />
                      <span>I already closed this account (check discrepancy)</span>
                    </label>
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={acc.userMarkedNotMine}
                        onChange={(e) => updateAccount(idx, 'userMarkedNotMine', e.target.checked)}
                      />
                      <span>I do not recognize this account</span>
                    </label>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <hr className="divider" />

          <div className="stack">
            <div className="row-between">
              <h3>Enquiries ({form.enquiries.length})</h3>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  setForm({ ...form, enquiries: [...form.enquiries, { ...EMPTY_ENQUIRY }] })
                }
              >
                <Plus size={14} /> Add enquiry
              </button>
            </div>

            {form.enquiries.map((enq, idx) => (
              <div
                key={idx}
                className="card card-compact form-grid"
                style={{ background: 'var(--bg-canvas)' }}
              >
                <div className="field">
                  <label>Lender name</label>
                  <input
                    className="input"
                    placeholder="e.g. Kotak Mahindra Bank"
                    value={enq.lenderName}
                    onChange={(e) => updateEnquiry(idx, 'lenderName', e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Enquiry date</label>
                  <input
                    className="input"
                    type="date"
                    required
                    value={enq.enquiryDate}
                    onChange={(e) => updateEnquiry(idx, 'enquiryDate', e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Type</label>
                  <select
                    className="select"
                    value={enq.enquiryType}
                    onChange={(e) => updateEnquiry(idx, 'enquiryType', e.target.value)}
                  >
                    <option value="credit_card">Credit card</option>
                    <option value="personal_loan">Personal loan</option>
                    <option value="home_loan">Home loan</option>
                    <option value="auto_loan">Auto loan</option>
                    <option value="unknown">Unknown</option>
                  </select>
                </div>
                <div className="field">
                  <label>Recognition</label>
                  <div className="row">
                    <select
                      className="select"
                      style={{ flex: 1 }}
                      value={enq.recognitionStatus}
                      onChange={(e) => updateEnquiry(idx, 'recognitionStatus', e.target.value)}
                    >
                      <option value="recognized">I recognize this</option>
                      <option value="unrecognized">Unrecognized</option>
                      <option value="unsure">Unsure</option>
                    </select>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() =>
                        setForm({
                          ...form,
                          enquiries: form.enquiries.filter((_, i) => i !== idx),
                        })
                      }
                      aria-label="Remove enquiry"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="row">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving & diagnosing...' : 'Save snapshot & run diagnosis'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {snapshots.length === 0 ? (
        <EmptyState
          icon={FilePlus2}
          title="No report snapshots yet"
          description="Add a manual report snapshot above, or load Priya's fictional sample snapshots to see how CreditTrail diagnoses and verifies credit issues."
        />
      ) : (
        <div className="card stack">
          <h2>Saved snapshots ({snapshots.length})</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Bureau</th>
                  <th>Score</th>
                  <th>Accounts</th>
                  <th>Enquiries</th>
                  <th>Source</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {snapshots.map((snap) => (
                  <tr key={snap.id}>
                    <td style={{ fontWeight: 600 }}>{formatDate(snap.report_date)}</td>
                    <td>{snap.bureau}</td>
                    <td className="tabular-nums">{snap.score ?? 'Not supplied'}</td>
                    <td className="tabular-nums">{snap.account_count}</td>
                    <td className="tabular-nums">{snap.enquiry_count}</td>
                    <td>
                      <Badge tone={snap.data_source === 'demo' ? 'warning' : 'info'}>
                        {snap.data_source === 'demo' ? 'Fictional demo' : 'Manual'}
                      </Badge>
                    </td>
                    <td>
                      <div className="row">
                        <Link to={`/reports/${snap.id}`} className="btn btn-secondary btn-sm">
                          <Eye size={13} /> View
                        </Link>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleDelete(snap.id)}
                          aria-label={`Delete snapshot ${snap.id}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

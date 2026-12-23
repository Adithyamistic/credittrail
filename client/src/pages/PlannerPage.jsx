import React, { useEffect, useState } from 'react';
import { Calculator } from 'lucide-react';
import { api } from '../services/api.js';
import { Alert, EmptyState, LoadingState, UtilizationBar } from '../components/UIPrimitives.jsx';
import { formatDate, formatINRFromPaise, formatINRFromRupees, humanizeLabel } from '../utils/format.js';

export function PlannerPage() {
  const [utilData, setUtilData] = useState(null);
  const [payments, setPayments] = useState([]);
  const [planned, setPlanned] = useState({});
  const [simulation, setSimulation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [payForm, setPayForm] = useState({
    lenderName: '',
    accountType: 'credit_card',
    amount: '',
    totalDue: '',
    minimumDue: '',
    paymentDate: new Date().toISOString().slice(0, 10),
    paymentStatus: 'paid_partial',
    notes: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [uRes, pRes] = await Promise.all([api.getUtilization(), api.listPayments()]);
      setUtilData(uRes.data);
      setPayments(pRes.data.payments || []);
      if (uRes.data?.utilization?.cards?.[0] && !payForm.lenderName) {
        setPayForm((f) => ({ ...f, lenderName: uRes.data.utilization.cards[0].lenderName }));
      }
    } catch (err) {
      setError(err.message || 'Could not load utilization planner');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSimulate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const plannedPayments = Object.entries(planned)
        .filter(([, amt]) => Number(amt) > 0)
        .map(([accountId, paymentAmount]) => ({
          accountId: Number(accountId),
          paymentAmount: String(paymentAmount),
        }));
      const res = await api.simulateUtilization({
        snapshotId: utilData.snapshotId,
        plannedPayments,
      });
      setSimulation(res.data);
    } catch (err) {
      setError(err.message || 'Simulation failed');
    }
  };

  const handleLogPayment = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.createPayment(payForm);
      setPayForm({
        ...payForm,
        amount: '',
        notes: '',
      });
      await loadData();
    } catch (err) {
      setError(err.message || 'Could not save payment record');
    }
  };

  if (loading) return <LoadingState label="Loading planner" />;

  const cards = utilData?.utilization?.cards || [];

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1>Payments & utilization planner</h1>
          <p className="page-subtitle">
            Explore how paying down card balances affects arithmetic utilization. Simulations never
            predict or guarantee a credit score change
          </p>
        </div>
      </div>

      <Alert tone="warning" title="Minimum due vs. full balance">
        Paying only the minimum amount due avoids a missed-payment status on that bill, but it is
        not equivalent to clearing the full outstanding balance — revolving interest accrues and
        reported utilization stays elevated.
      </Alert>

      {error && <Alert tone="danger">{error}</Alert>}

      {cards.length === 0 ? (
        <EmptyState
          icon={Calculator}
          title="No credit cards available"
          description="Add a report snapshot containing active credit cards with positive credit limits to use the utilization simulator."
        />
      ) : (
        <form onSubmit={handleSimulate} className="card stack">
          <div>
            <h2>What-if utilization simulator</h2>
            <p className="meta-text" style={{ marginTop: 4 }}>
              Current utilization: {utilData.utilization.aggregateUtilizationPercent ?? '—'}% ·
              Educational guideline: {utilData.utilization.thresholdPercent}%
            </p>
          </div>

          <div className="stack">
            {cards
              .filter((c) => c.includedInAggregate)
              .map((c) => (
                <div
                  key={c.id}
                  className="row-between"
                  style={{
                    padding: 16,
                    borderRadius: 'var(--radius-control)',
                    background: 'var(--bg-canvas)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 500 }}>{c.lenderName}</div>
                    <div className="meta-text" style={{ marginTop: 4 }}>
                      {formatINRFromPaise(c.outstandingBalancePaise)} /{' '}
                      {formatINRFromPaise(c.creditLimitPaise)} · {c.utilizationPercent}%
                    </div>
                  </div>
                  <div className="field" style={{ width: 200 }}>
                    <label>Planned payment (₹)</label>
                    <input
                      className="input mono"
                      type="number"
                      min="0"
                      step="1"
                      placeholder="0"
                      value={planned[c.id] || ''}
                      onChange={(e) => setPlanned({ ...planned, [c.id]: e.target.value })}
                    />
                  </div>
                </div>
              ))}
          </div>

          <div>
            <button type="submit" className="btn btn-primary">
              <Calculator size={16} strokeWidth={1.5} /> Calculate change
            </button>
          </div>

          {simulation && (
            <div
              className="stack"
              style={{
                padding: 16,
                borderRadius: 'var(--radius-control)',
                background: 'var(--sem-positive-bg)',
                border: '1px solid var(--sem-positive-border)',
              }}
            >
              <div className="row-between">
                <span style={{ fontWeight: 500 }}>Projected aggregate utilization</span>
                <span className="mono" style={{ fontWeight: 500, fontSize: 16 }}>
                  {simulation.before.aggregateUtilizationPercent}% →{' '}
                  {simulation.after.aggregateUtilizationPercent}% (
                  {simulation.deltaPercent > 0 ? '+' : ''}
                  {simulation.deltaPercent}%)
                </span>
              </div>
              <UtilizationBar
                percent={simulation.after.aggregateUtilizationPercent}
                threshold={simulation.after.thresholdPercent}
              />
              <div className="field-hint">{simulation.disclaimer}</div>
            </div>
          )}
        </form>
      )}

      <div className="card stack">
        <h2>Log a repayment record</h2>
        <form onSubmit={handleLogPayment} className="form-grid">
          <div className="field">
            <label>Lender / card</label>
            <input
              className="input"
              required
              value={payForm.lenderName}
              onChange={(e) => setPayForm({ ...payForm, lenderName: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Amount paid (₹)</label>
            <input
              className="input mono"
              type="number"
              required
              min="0"
              step="0.01"
              value={payForm.amount}
              onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Payment date</label>
            <input
              className="input mono"
              type="date"
              required
              value={payForm.paymentDate}
              onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Payment status</label>
            <select
              className="select"
              value={payForm.paymentStatus}
              onChange={(e) => setPayForm({ ...payForm, paymentStatus: e.target.value })}
            >
              <option value="paid_full">Paid full due</option>
              <option value="paid_partial">Paid partial balance</option>
              <option value="paid_minimum">Paid minimum due only</option>
              <option value="scheduled">Scheduled</option>
              <option value="missed">Missed</option>
            </select>
          </div>
          <div className="field field-full">
            <button type="submit" className="btn btn-secondary" style={{ alignSelf: 'flex-start' }}>
              Save payment record
            </button>
          </div>
        </form>

        {payments.length > 0 && (
          <div className="table-wrap" style={{ marginTop: 8 }}>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Lender</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="mono">{formatDate(p.payment_date)}</td>
                    <td style={{ fontWeight: 500 }}>{p.lender_name}</td>
                    <td className="mono">{formatINRFromRupees(p.amount)}</td>
                    <td>{humanizeLabel(p.payment_status)}</td>
                    <td className="field-hint">{p.notes || '—'}</td>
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

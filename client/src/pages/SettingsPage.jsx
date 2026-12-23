import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Trash2 } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Alert, Badge } from '../components/UIPrimitives.jsx';
import { formatDate } from '../utils/format.js';

export function SettingsPage() {
  const { user, consents, refreshUser, logout } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: user?.name || '',
    goal: user?.goal || '',
    cityRegion: user?.city_region || '',
    utilizationThreshold: user?.utilization_threshold || 30,
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    setSaving(true);
    try {
      await api.updateProfile({
        name: form.name,
        goal: form.goal,
        cityRegion: form.cityRegion,
        utilizationThreshold: Number(form.utilizationThreshold),
      });
      await refreshUser();
      setMessage('Profile preferences saved.');
    } catch (err) {
      setError(err.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    setError('');
    try {
      const data = await api.exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'credittrail-export.json';
      a.click();
      URL.revokeObjectURL(url);
      setMessage('Export downloaded as credittrail-export.json.');
    } catch (err) {
      setError(err.message || 'Export failed.');
    }
  };

  const handleDeleteAccount = async () => {
    const confirmed = window.confirm(
      'Permanently delete your CreditTrail account and ALL snapshots, cases, disputes, and payment records? This cannot be undone.'
    );
    if (!confirmed) return;
    try {
      await api.deleteAccount();
      await logout();
      navigate('/');
    } catch (err) {
      setError(err.message || 'Could not delete account.');
    }
  };

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1>Privacy & Settings</h1>
          <p className="page-subtitle">
            Manage your educational guideline settings, review data provenance, export your records,
            or permanently delete your account.
          </p>
        </div>
      </div>

      {message && <Alert tone="success">{message}</Alert>}
      {error && <Alert tone="danger">{error}</Alert>}

      <div className="card stack">
        <h2>Profile & guideline preferences</h2>
        <form onSubmit={handleSave} className="form-grid">
          <div className="field">
            <label htmlFor="prof-name">Display name</label>
            <input
              id="prof-name"
              className="input"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="prof-city">City / region (optional)</label>
            <input
              id="prof-city"
              className="input"
              value={form.cityRegion}
              onChange={(e) => setForm({ ...form, cityRegion: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="prof-goal">Credit goal</label>
            <input
              id="prof-goal"
              className="input"
              value={form.goal}
              onChange={(e) => setForm({ ...form, goal: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="prof-thresh">Educational utilization guideline (%)</label>
            <input
              id="prof-thresh"
              className="input"
              type="number"
              min={5}
              max={90}
              value={form.utilizationThreshold}
              onChange={(e) => setForm({ ...form, utilizationThreshold: e.target.value })}
            />
            <span className="field-hint">
              Configurable educational target — not an official universal bureau cutoff.
            </span>
          </div>
          <div className="field field-full">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save preferences'}
            </button>
          </div>
        </form>
      </div>

      <div className="card stack">
        <div className="row-between">
          <h2>Data provenance & privacy</h2>
          <Badge tone={user?.is_demo_user ? 'warning' : 'info'}>
            {user?.is_demo_user ? 'Contains fictional demo data' : 'User-entered account'}
          </Badge>
        </div>
        <p>
          CreditTrail stores only the data you enter (or fictional sample data if you load Priya
          Sharma&apos;s demo). It is <strong>not</strong> connected to CIBIL, Experian, Equifax,
          CRIF High Mark, or any bank. It never asks for or stores card numbers, CVVs, PINs, OTPs,
          bank passwords, PAN, or Aadhaar.
        </p>
        <p className="field-hint">
          Note: This is a local hiring-assignment MVP and does not claim production-grade
          regulatory certification.
        </p>

        {consents?.length > 0 && (
          <div className="field-hint">
            Consent version {consents[0].consent_version} accepted on{' '}
            {formatDate(consents[0].accepted_at)}.
          </div>
        )}

        <hr className="divider" />

        <div className="row">
          <button type="button" className="btn btn-secondary" onClick={handleExport}>
            <Download size={15} /> Export my data (JSON)
          </button>
          <button type="button" className="btn btn-danger" onClick={handleDeleteAccount}>
            <Trash2 size={15} /> Delete account permanently
          </button>
        </div>
      </div>
    </div>
  );
}

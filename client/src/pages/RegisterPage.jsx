import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo.jsx';
import { Alert } from '../components/UIPrimitives.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    goal: '',
    cityRegion: '',
    acceptConsent: false,
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.acceptConsent) {
      setError('Please acknowledge the privacy and MVP disclaimer to continue.');
      return;
    }
    setSubmitting(true);
    try {
      await register(form);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="public-page">
      <header className="public-nav">
        <Link to="/" style={{ textDecoration: 'none' }}>
          <BrandLogo />
        </Link>
        <Link to="/login" className="btn btn-secondary btn-sm">
          Sign in
        </Link>
      </header>

      <main className="auth-container">
        <div className="auth-card stack-lg">
          <div>
            <h1>Create your account</h1>
            <p className="page-subtitle">
              Your data stays isolated to your account. Do not enter card numbers, CVV, OTPs,
              PAN, or Aadhaar.
            </p>
          </div>

          {error && <Alert tone="danger">{error}</Alert>}

          <form onSubmit={handleSubmit} className="stack">
            <div className="field">
              <label htmlFor="reg-name">Full name</label>
              <input
                id="reg-name"
                className="input"
                type="text"
                required
                minLength={2}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Rohan Verma"
              />
            </div>

            <div className="field">
              <label htmlFor="reg-email">Email address</label>
              <input
                id="reg-email"
                className="input"
                type="email"
                required
                autoComplete="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
              />
            </div>

            <div className="field">
              <label htmlFor="reg-password">Password</label>
              <input
                id="reg-password"
                className="input"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Minimum 8 characters"
              />
            </div>

            <div className="field">
              <label htmlFor="reg-goal">Credit goal (optional)</label>
              <input
                id="reg-goal"
                className="input"
                type="text"
                value={form.goal}
                onChange={(e) => setForm({ ...form, goal: e.target.value })}
                placeholder="e.g. Prepare for a home loan in 6 months"
              />
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.acceptConsent}
                onChange={(e) => setForm({ ...form, acceptConsent: e.target.checked })}
              />
              <span>
                I understand CreditTrail is an informational MVP using manually entered or
                fictional demo data. It is not connected to live credit bureaus, does not predict
                scores, and does not provide legal advice.
              </span>
            </label>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
              style={{ marginTop: 4 }}
            >
              {submitting ? 'Creating account...' : 'Create account'}
            </button>
          </form>

          <p style={{ fontSize: 13, textAlign: 'center' }}>
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </main>
    </div>
  );
}

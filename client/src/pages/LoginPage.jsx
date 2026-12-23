import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo.jsx';
import { Alert } from '../components/UIPrimitives.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login({ email, password });
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Sign in failed.');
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
        <Link to="/register" className="btn btn-secondary btn-sm">
          Create account
        </Link>
      </header>

      <main className="auth-container">
        <div className="auth-card stack-lg">
          <div>
            <h1>Sign in to CreditTrail</h1>
            <p className="page-subtitle">
              Access your report snapshots, improvement plan, and verification history.
            </p>
          </div>

          {error && <Alert tone="danger">{error}</Alert>}

          <form onSubmit={handleSubmit} className="stack">
            <div className="field">
              <label htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                className="input"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>

            <div className="field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                className="input"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
              style={{ marginTop: 6 }}
            >
              {submitting ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p style={{ fontSize: 13, textAlign: 'center' }}>
            New to CreditTrail? <Link to="/register">Create an account</Link> or{' '}
            <Link to="/">explore the fictional demo</Link>.
          </p>
        </div>
      </main>
    </div>
  );
}

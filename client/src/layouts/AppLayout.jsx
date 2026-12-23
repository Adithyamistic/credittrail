import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Calculator,
  FileSpreadsheet,
  FileText,
  GitCompareArrows,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Scale,
  Settings,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/reports', label: 'Report review', icon: FileText },
  { to: '/plan', label: 'Improvement plan', icon: ListChecks },
  { to: '/progress', label: 'Progress & verify', icon: GitCompareArrows },
  { to: '/disputes', label: 'Disputes', icon: Scale },
  { to: '/planner', label: 'Utilization planner', icon: Calculator },
];

const TITLES = {
  '/dashboard': 'Credit profile overview',
  '/reports/': 'Snapshot details',
  '/reports': 'Credit report snapshots',
  '/plan': 'Prioritized improvement plan',
  '/cases': 'Case details',
  '/progress': 'Progress & verification',
  '/disputes': 'Dispute tracker',
  '/planner': 'Payments & utilization planner',
  '/settings': 'Privacy & settings',
};

export function AppLayout() {
  const { user, logout, loadDemoData } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const currentTitle =
    Object.entries(TITLES).find(([path]) => location.pathname.startsWith(path))?.[1] ||
    'CreditTrail';

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const handleResetDemo = async () => {
    setDemoBusy(true);
    try {
      await loadDemoData();
      navigate('/dashboard');
      window.location.reload();
    } finally {
      setDemoBusy(false);
    }
  };

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Primary navigation">
        <div className="sidebar-brand">
          <BrandLogo showTagline />
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ display: sidebarOpen ? 'inline-flex' : 'none' }}
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section-label">Workflow</div>
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <span className="sidebar-icon-slot">
                <Icon size={16} strokeWidth={1.5} />
              </span>
              <span>{label}</span>
            </NavLink>
          ))}

          <div className="sidebar-section-label">Account</div>
          <NavLink
            to="/settings"
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <span className="sidebar-icon-slot">
              <Settings size={16} strokeWidth={1.5} />
            </span>
            <span>Privacy & settings</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
            {user?.name}
          </div>
          <div className="mono" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {user?.email}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ justifyContent: 'flex-start', paddingLeft: 0, marginTop: 8 }}
            onClick={handleLogout}
          >
            <LogOut size={16} strokeWidth={1.5} />
            Sign out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={16} strokeWidth={1.5} />
            </button>
            <div className="topbar-title">{currentTitle}</div>
          </div>

          <div className="topbar-actions">
            {!user?.is_demo_user && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleResetDemo}
                disabled={demoBusy}
              >
                <FileSpreadsheet size={16} strokeWidth={1.5} />
                {demoBusy ? 'Loading demo' : 'Load demo'}
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleLogout}
            >
              <LogOut size={16} strokeWidth={1.5} />
              Sign out
            </button>
          </div>
        </header>

        {Boolean(user?.is_demo_user) && (
          <div className="demo-banner">
            <span>
              <strong>Fictional Demo Mode:</strong> Priya Sharma sample profile (Mumbai region).
              Not connected to any real credit bureau or bank.
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleResetDemo}
              disabled={demoBusy}
            >
              {demoBusy ? 'Resetting' : 'Reset demo data'}
            </button>
          </div>
        )}

        <main className="page-content page-enter">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

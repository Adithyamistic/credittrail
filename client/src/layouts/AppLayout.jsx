import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Calculator,
  FileText,
  GitCompareArrows,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Scale,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/reports', label: 'Report Review', icon: FileText },
  { to: '/plan', label: 'Improvement Plan', icon: ListChecks },
  { to: '/progress', label: 'Progress & Verify', icon: GitCompareArrows },
  { to: '/disputes', label: 'Disputes', icon: Scale },
  { to: '/planner', label: 'Utilization Planner', icon: Calculator },
];

const TITLES = {
  '/dashboard': 'Credit Profile Overview',
  '/reports/': 'Snapshot Details',
  '/reports': 'Credit Report Snapshots',
  '/plan': 'Prioritized Improvement Plan',
  '/cases': 'Case Details & Evidence',
  '/progress': 'Report Comparison & Verification',
  '/disputes': 'Dispute Tracker',
  '/planner': 'Payments & Utilization Planner',
  '/settings': 'Privacy & Settings',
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
        <div className="sidebar-brand row-between">
          <BrandLogo light showTagline />
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ color: '#fff', display: sidebarOpen ? 'inline-flex' : 'none' }}
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section-label">Core Workflow</div>
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <Icon size={17} />
              <span>{label}</span>
            </NavLink>
          ))}

          <div className="sidebar-section-label">Account</div>
          <NavLink
            to="/settings"
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <Settings size={17} />
            <span>Privacy & Settings</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div style={{ fontWeight: 600, color: '#f8fafc', marginBottom: 2 }}>
            {user?.name}
          </div>
          <div style={{ opacity: 0.72, overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {user?.email}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ color: 'rgba(248,250,252,0.8)', paddingLeft: 0, marginTop: 10 }}
            onClick={handleLogout}
          >
            <LogOut size={14} />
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
              <Menu size={18} />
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
                <Sparkles size={14} />
                {demoBusy ? 'Loading...' : 'Load Priya Demo'}
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleLogout}
            >
              <LogOut size={14} />
              Sign out
            </button>
          </div>
        </header>

        {Boolean(user?.is_demo_user) && (
          <div className="demo-banner">
            <span>
              <strong>Fictional Demo Mode:</strong> Viewing Priya Sharma&apos;s sample profile
              (Mumbai region). Not connected to any real credit bureau or bank.
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleResetDemo}
              disabled={demoBusy}
            >
              {demoBusy ? 'Resetting...' : 'Reset Demo Data'}
            </button>
          </div>
        )}

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

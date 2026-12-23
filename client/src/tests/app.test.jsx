import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App.jsx';
import { AuthProvider } from '../context/AuthContext.jsx';

function renderAt(initialRoute = '/') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.restoreAllMocks();
});

describe('CreditTrail frontend', () => {
  it('renders Landing page with tagline, proof principle, and Priya demo CTA', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      headers: { get: () => 'application/json' },
      json: async () => ({ success: false, error: { message: 'Unauthorized' } }),
    });

    renderAt('/');
    expect(await screen.findByText(/Know what to fix first/i)).toBeInTheDocument();
    expect(screen.getByText(/Proof, not checkboxes/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Explore Priya's Fictional Demo/i })).toBeInTheDocument();
  });

  it('redirects unauthenticated users from /dashboard to /login', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      headers: { get: () => 'application/json' },
      json: async () => ({ success: false, error: { message: 'Unauthorized' } }),
    });

    renderAt('/dashboard');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Sign in to CreditTrail/i })).toBeInTheDocument();
    });
  });

  it('renders authenticated Dashboard with fictional demo banner and KPIs', async () => {
    const mockFetch = vi.fn(async (url) => {
      const okJson = (data) => ({
        ok: true,
        status: 200,
        headers: { get: () => 'application/json' },
        json: async () => ({ success: true, data }),
      });

      if (url.endsWith('/auth/me')) {
        return okJson({
          user: {
            id: 1,
            name: 'Priya Sharma (Demo)',
            email: 'demo@credittrail.local',
            is_demo_user: 1,
            utilization_threshold: 30,
          },
          consents: [],
        });
      }
      if (url.includes('/analysis/overview')) {
        return okJson({
          analysis: {
            hasSnapshot: true,
            bureau: 'CIBIL',
            reportDate: '2026-12-16',
            dataSource: 'demo',
            score: 708,
            bureauExplanation: 'Bureau models are proprietary.',
            completeness: { percent: 94, label: 'High completeness', missingFields: [] },
            utilization: {
              thresholdPercent: 30,
              guidelineNote: 'Educational guideline only.',
              totalActiveCardCount: 2,
              includedCardCount: 2,
              excludedCardCount: 0,
              isPartial: false,
              aggregateUtilizationPercent: 22.4,
              cards: [
                {
                  id: 1,
                  lenderName: 'HDFC Regalia Card (Demo)',
                  externalReference: 'CC-DEMO-01',
                  utilizationPercent: 28,
                  outstandingBalancePaise: 3360000,
                  creditLimitPaise: 12000000,
                  includedInAggregate: true,
                  isOverLimit: false,
                  reductionToTargetPaise: 0,
                },
              ],
            },
          },
          caseSummary: {
            total: 5,
            openCount: 4,
            confirmedCount: 1,
            unresolvedCount: 2,
            awaitingReportCount: 1,
            highestPriorityCase: {
              id: 10,
              title: 'Overdue or late-payment indicator on Axis Personal Loan (Demo)',
              description: 'Reported overdue amount remains present.',
              severity: 'critical',
              status: 'unresolved',
            },
          },
          latestVerification: {
            verification_status: 'confirmed',
            newer_bureau: 'CIBIL',
            newer_report_date: '2026-12-16',
            case_title: 'High credit utilization on HDFC Regalia Card (Demo)',
            evidence_summary: 'Utilization dropped from 78% to 28%.',
          },
          reportingRegulation: { caveat: 'Estimated dates only.' },
        });
      }
      if (url.includes('/analysis/factors')) {
        return okJson({
          factors: [
            {
              key: 'credit_utilization',
              title: 'Credit utilization',
              established: '22.4% known utilization',
              inferred: 'Within 30% guideline',
              unknown: 'Mid-cycle balance',
            },
          ],
        });
      }
      return okJson({});
    });

    global.fetch = mockFetch;

    renderAt('/dashboard');
    expect(await screen.findByText(/Fictional Demo Mode:/i)).toBeInTheDocument();
    expect(await screen.findByText('708')).toBeInTheDocument();
    expect(screen.getByText('22.4%')).toBeInTheDocument();
    expect(screen.getByText('HDFC Regalia Card (Demo)')).toBeInTheDocument();
  });
});

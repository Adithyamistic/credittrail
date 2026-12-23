const API_BASE = '/api';

export class ApiError extends Error {
  constructor(status, message, code, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request(path, options = {}) {
  const config = {
    method: options.method || 'GET',
    credentials: 'include',
    headers: {
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  };

  const res = await fetch(`${API_BASE}${path}`, config);
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const errObj = data?.error || {};
    throw new ApiError(
      res.status,
      errObj.message || `Request failed with status ${res.status}`,
      errObj.code || 'REQUEST_FAILED',
      errObj.details
    );
  }

  return data;
}

export const api = {
  // Auth
  register: (body) => request('/auth/register', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request('/auth/me'),

  // Profile
  getProfile: () => request('/profile'),
  updateProfile: (body) => request('/profile', { method: 'PUT', body }),

  // Snapshots
  listSnapshots: () => request('/snapshots'),
  createSnapshot: (body) => request('/snapshots', { method: 'POST', body }),
  getSnapshot: (id) => request(`/snapshots/${id}`),
  deleteSnapshot: (id) => request(`/snapshots/${id}`, { method: 'DELETE' }),
  compareSnapshot: (id, body = {}) => request(`/snapshots/${id}/compare`, { method: 'POST', body }),

  // Analysis
  getOverview: (snapshotId) =>
    request(`/analysis/overview${snapshotId ? `?snapshotId=${snapshotId}` : ''}`),
  getUtilization: (snapshotId) =>
    request(`/analysis/utilization${snapshotId ? `?snapshotId=${snapshotId}` : ''}`),
  getFactors: (snapshotId) =>
    request(`/analysis/factors${snapshotId ? `?snapshotId=${snapshotId}` : ''}`),
  simulateUtilization: (body) =>
    request('/analysis/simulate-utilization', { method: 'POST', body }),

  // Cases
  listCases: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    ).toString();
    return request(`/cases${qs ? `?${qs}` : ''}`);
  },
  getCase: (id) => request(`/cases/${id}`),
  updateCase: (id, body) => request(`/cases/${id}`, { method: 'PATCH', body }),
  addCaseAction: (id, body) => request(`/cases/${id}/actions`, { method: 'POST', body }),
  getCaseHistory: (id) => request(`/cases/${id}/history`),

  // Verifications
  listVerifications: () => request('/verifications'),

  // Disputes
  listDisputes: () => request('/disputes'),
  createDispute: (body) => request('/disputes', { method: 'POST', body }),
  updateDispute: (id, body) => request(`/disputes/${id}`, { method: 'PATCH', body }),
  getDisputeLetter: (id) => request(`/disputes/${id}/letter`),

  // Payments
  listPayments: () => request('/payments'),
  createPayment: (body) => request('/payments', { method: 'POST', body }),

  // Demo
  loadDemo: () => request('/demo/load', { method: 'POST' }),

  // Privacy & Data
  exportData: () => request('/export'),
  deleteAccount: () => request('/account', { method: 'DELETE' }),
};

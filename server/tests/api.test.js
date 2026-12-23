import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { closeDb, createDatabase, setDb } from '../src/db/database.js';

let app;

beforeEach(() => {
  const memDb = createDatabase(':memory:');
  setDb(memDb);
  app = createApp();
});

afterEach(() => {
  closeDb();
});

async function registerUser(agent, overrides = {}) {
  const payload = {
    name: 'Test User',
    email: `user.${Math.random().toString(36).slice(2)}@example.com`,
    password: 'StrongPassword123!',
    acceptConsent: true,
    ...overrides,
  };
  const res = await agent.post('/api/auth/register').send(payload);
  return { res, payload };
}

describe('API integration, security & isolation', () => {
  it('blocks unauthenticated access to protected routes', async () => {
    const res = await request(app).get('/api/snapshots');
    expect(res.status).toBe(401);
  });

  it('registers, rejects invalid password login, and allows valid login', async () => {
    const agent = request.agent(app);
    const { res: regRes, payload } = await registerUser(agent);
    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.password_hash).toBeUndefined();

    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: payload.email, password: 'WrongPassword!' });
    expect(badLogin.status).toBe(401);

    const goodLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: payload.email, password: payload.password });
    expect(goodLogin.status).toBe(200);
  });

  it('validates invalid snapshot payloads cleanly', async () => {
    const agent = request.agent(app);
    await registerUser(agent);
    const res = await agent.post('/api/snapshots').send({
      bureau: 'UNKNOWN_BUREAU',
      reportDate: 'not-a-date',
      score: 999,
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('enforces strict user data isolation (User A cannot access User B records)', async () => {
    const agentA = request.agent(app);
    const agentB = request.agent(app);
    await registerUser(agentA, { email: 'alice@example.com' });
    await registerUser(agentB, { email: 'bob@example.com' });

    const snapA = await agentA.post('/api/snapshots').send({
      bureau: 'CIBIL',
      reportDate: '2026-11-01',
      score: 710,
      accounts: [
        {
          externalReference: 'A-CC-1',
          accountType: 'credit_card',
          lenderName: 'Alice Card',
          accountStatus: 'active',
          creditLimit: 100000,
          outstandingBalance: 75000,
        },
      ],
    });
    expect(snapA.status).toBe(201);
    const snapAId = snapA.body.data.snapshot.id;

    const casesA = await agentA.get('/api/cases');
    const caseAId = casesA.body.data.cases[0].id;

    // Bob tries to read/delete Alice's snapshot and case
    expect((await agentB.get(`/api/snapshots/${snapAId}`)).status).toBe(404);
    expect((await agentB.delete(`/api/snapshots/${snapAId}`)).status).toBe(404);
    expect((await agentB.get(`/api/cases/${caseAId}`)).status).toBe(404);
  });

  it('enforces Proof-not-Checkboxes rule: cannot manually confirm a case without verification', async () => {
    const agent = request.agent(app);
    await registerUser(agent);
    await agent.post('/api/snapshots').send({
      bureau: 'CIBIL',
      reportDate: '2026-10-31',
      score: 690,
      accounts: [
        {
          externalReference: 'CC-1',
          accountType: 'credit_card',
          lenderName: 'Test Card',
          accountStatus: 'active',
          creditLimit: 100000,
          outstandingBalance: 80000,
        },
      ],
    });
    const list = await agent.get('/api/cases');
    const caseId = list.body.data.cases[0].id;

    // Attempting to manually mark confirmed must fail with 400 PROOF_REQUIRED
    const patchRes = await agent.patch(`/api/cases/${caseId}`).send({ status: 'confirmed' });
    expect(patchRes.status).toBe(400);
    expect(patchRes.body.error.code).toBe('PROOF_REQUIRED');

    // Recording a payment action leaves it awaiting_report, NOT confirmed
    const actionRes = await agent.post(`/api/cases/${caseId}/actions`).send({
      actionType: 'payment_recorded',
      description: 'Paid ₹55,000 toward card',
      actionDate: '2026-11-12',
      status: 'reported_complete',
    });
    expect(actionRes.status).toBe(201);
    expect(actionRes.body.data.case.status).toBe('awaiting_report');
  });

  it('loads Priya demo profile, verifies case states, exports data, and deletes account cleanly', async () => {
    const agent = request.agent(app);
    await registerUser(agent, { email: 'priya.demo@example.com' });

    const demoRes = await agent.post('/api/demo/load');
    expect(demoRes.status).toBe(200);
    expect(demoRes.body.data.snapshotsLoaded).toBe(2);
    expect(demoRes.body.data.comparisonSummary.confirmed).toBeGreaterThanOrEqual(1);
    expect(demoRes.body.data.comparisonSummary.unresolved).toBeGreaterThanOrEqual(1);

    const casesRes = await agent.get('/api/cases');
    const statuses = casesRes.body.data.cases.map((c) => c.status);
    expect(statuses).toContain('confirmed');
    expect(statuses).toContain('unresolved');
    expect(statuses).toContain('awaiting_report');

    const disputesRes = await agent.get('/api/disputes');
    expect(disputesRes.body.data.disputes.length).toBeGreaterThanOrEqual(1);
    const disputeId = disputesRes.body.data.disputes[0].id;
    const badStatus = await agent.patch(`/api/disputes/${disputeId}`).send({ status: 'bogus_status' });
    expect(badStatus.status).toBe(400);

    const letterRes = await agent.get(`/api/disputes/${disputeId}/letter`);
    expect(letterRes.status).toBe(200);
    expect(letterRes.body.data.letter).toContain('RBI/2023-24/72');

    const exportRes = await agent.get('/api/export');
    expect(exportRes.status).toBe(200);
    expect(exportRes.body.snapshots).toHaveLength(2);

    const delRes = await agent.delete('/api/account');
    expect(delRes.status).toBe(200);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
});

import { getDb } from '../../db/database.js';
import {
  createSnapshotWithChildren,
  deleteDemoDataForUser,
  getSnapshotRawRecords,
} from '../../repositories/snapshotRepo.js';
import {
  addCaseActionForUser,
  listCasesByUser,
  upsertCasesFromRecommendations,
} from '../../repositories/caseRepo.js';
import { createDisputeForUser } from '../../repositories/disputeRepo.js';
import { createPaymentRecord } from '../../repositories/paymentRepo.js';
import { setDemoUserFlag, updateUserProfile } from '../../repositories/userRepo.js';
import { generateRecommendations } from '../recommendations/recommendationEngine.js';
import { compareSnapshots } from '../verification/comparisonService.js';
import { recordComparisonVerifications } from '../../repositories/verificationRepo.js';
import { estimateNextRecheckDate } from '../verification/reportingCycleService.js';

/**
 * Loads Priya Sharma's fictional demonstration dataset for the authenticated user.
 * Completely resettable and strictly labelled `data_source: 'demo'`.
 *
 * Showcases the full "Proof, not checkboxes" verification loop:
 * 1. High credit utilization on HDFC Regalia Card (Demo) -> action paid ₹60,000
 *    -> CONFIRMED in newer 2026-12-16 snapshot (78% -> 28%).
 * 2. Overdue EMI on Axis Personal Loan (Demo) -> user recorded note/call
 *    -> UNRESOLVED (still present in newer 2026-12-16 snapshot).
 * 3. Closed Consumer Durable loan still showing active -> dispute logged
 *    -> UNRESOLVED / under active 30-day dispute tracker.
 * 4. Unrecognized enquiry (Unknown NBFC Finance) -> user reported contacting
 *    bureau on 2026-12-18 (after the Dec 16 snapshot) -> AWAITING NEWER REPORT.
 * 5. Multiple recent enquiries -> educational review case.
 */
export function loadDemoProfile(userId) {
  const db = getDb();

  // Clear previous demo rows first so demo loading is always idempotent/resettable
  deleteDemoDataForUser(userId);
  // Also clear demo-linked payment records by note prefix
  db.prepare(`DELETE FROM payment_records WHERE user_id = ? AND notes LIKE '[DEMO]%'`).run(userId);

  updateUserProfile(userId, {
    goal: 'Prepare credit profile for a future home loan (fictional demo goal)',
    cityRegion: 'Mumbai region',
  });
  setDemoUserFlag(userId, true);

  // Snapshot 1 — Older (2026-10-31, CIBIL, fictional score 682)
  const snap1 = createSnapshotWithChildren(userId, {
    bureau: 'CIBIL',
    reportDate: '2026-10-31',
    score: 682,
    scoreSource: 'demo_fictional',
    dataSource: 'demo',
    remarks:
      'Fictional demo snapshot #1 for Priya (age 29, salaried, Mumbai region). Not real bureau data.',
    accounts: [
      {
        externalReference: 'CC-DEMO-01',
        accountType: 'credit_card',
        lenderName: 'HDFC Regalia Card (Demo)',
        ownershipStatus: 'individual',
        accountStatus: 'active',
        creditLimit: 120000,
        outstandingBalance: 93600,
        totalDue: 93600,
        minimumDue: 4680,
        overdueAmount: 0,
        dueDate: '2026-11-18',
        openedDate: '2022-04-10',
        paymentHistory: '000,000,000,000',
        notes: 'High revolving utilization (78%) — fictional demo card.',
      },
      {
        externalReference: 'CC-DEMO-02',
        accountType: 'credit_card',
        lenderName: 'ICICI Coral Card (Demo)',
        ownershipStatus: 'individual',
        accountStatus: 'active',
        creditLimit: 80000,
        outstandingBalance: 12000,
        totalDue: 12000,
        minimumDue: 600,
        overdueAmount: 0,
        dueDate: '2026-11-22',
        openedDate: '2021-01-15',
        paymentHistory: '000,000,000,000',
        notes: 'Low utilization (15%) — fictional demo card.',
      },
      {
        externalReference: 'PL-DEMO-01',
        accountType: 'personal_loan',
        lenderName: 'Axis Personal Loan (Demo)',
        ownershipStatus: 'individual',
        accountStatus: 'overdue',
        creditLimit: null,
        outstandingBalance: 245000,
        totalDue: 14200,
        minimumDue: null,
        overdueAmount: 14200,
        dueDate: '2026-11-05',
        openedDate: '2024-06-01',
        paymentHistory: '000,030,000,000',
        notes: 'Historical 30-day missed EMI reported — fictional demo loan.',
      },
      {
        externalReference: 'CD-DEMO-01',
        accountType: 'consumer_durable_loan',
        lenderName: 'Bajaj Finserv CD Loan (Demo)',
        ownershipStatus: 'individual',
        accountStatus: 'active',
        creditLimit: null,
        outstandingBalance: 0,
        totalDue: 0,
        minimumDue: null,
        overdueAmount: 0,
        openedDate: '2025-02-12',
        paymentHistory: '000,000,000,000',
        userMarkedClosed: true,
        notes: 'Fictional user holds NOC from Aug 2026, but report still shows active.',
      },
    ],
    enquiries: [
      {
        lenderName: 'Unknown NBFC Finance (Demo)',
        enquiryType: 'personal_loan',
        enquiryDate: '2026-10-22',
        recognitionStatus: 'unrecognized',
      },
      {
        lenderName: 'Kotak Mahindra Bank (Demo)',
        enquiryType: 'personal_loan',
        enquiryDate: '2026-10-12',
        recognitionStatus: 'recognized',
      },
      {
        lenderName: 'IndusInd Bank (Demo)',
        enquiryType: 'credit_card',
        enquiryDate: '2026-09-28',
        recognitionStatus: 'recognized',
      },
    ],
  });

  // Generate cases from snapshot 1
  const raw1 = getSnapshotRawRecords(snap1.id);
  const recs1 = generateRecommendations({
    snapshot: snap1,
    accounts: raw1.accounts,
    enquiries: raw1.enquiries,
    thresholdPercent: 30,
  });
  upsertCasesFromRecommendations(userId, recs1);

  const initialCases = listCasesByUser(userId);
  const cardUtilCase = initialCases.find((c) => c.rule_code === 'R2_HIGH_UTILIZATION');
  const overdueCase = initialCases.find((c) => c.rule_code === 'R1_OVERDUE');
  const closedCase = initialCases.find((c) => c.rule_code === 'R6_CLOSED_STILL_ACTIVE');
  const unrecEnqCase = initialCases.find((c) => c.rule_code === 'R3_UNRECOGNIZED_ENQUIRY');

  // Record realistic user actions BEFORE snapshot 2
  if (cardUtilCase) {
    addCaseActionForUser(
      cardUtilCase.id,
      userId,
      {
        actionType: 'payment_recorded',
        description: 'Paid ₹60,000 toward HDFC Regalia Card (Demo) ahead of billing cycle.',
        actionDate: '2026-11-20',
        status: 'reported_complete',
        notes: 'Fictional demo payment recorded to lower utilization from 78% toward 30%.',
      },
      'awaiting_report',
      estimateNextRecheckDate('2026-11-20')
    );
  }

  createPaymentRecord(userId, {
    lenderName: 'HDFC Regalia Card (Demo)',
    accountType: 'credit_card',
    amount: 60000,
    totalDue: 93600,
    minimumDue: 4680,
    dueDate: '2026-11-18',
    paymentDate: '2026-11-20',
    paymentStatus: 'paid_partial',
    notes: '[DEMO] Fictional partial paydown before reporting reference date.',
  });

  if (overdueCase) {
    addCaseActionForUser(
      overdueCase.id,
      userId,
      {
        actionType: 'contacted_lender',
        description: 'Called Axis support (Demo) to request overdue ledger breakdown.',
        actionDate: '2026-11-24',
        status: 'in_progress',
        notes: 'Requested confirmation of overdue ₹14,200 breakup before settlement.',
      },
      'action_planned',
      estimateNextRecheckDate('2026-11-24')
    );
  }

  if (closedCase) {
    createDisputeForUser(userId, {
      caseId: closedCase.id,
      bureau: 'CIBIL',
      lenderName: 'Bajaj Finserv CD Loan (Demo)',
      disputeType: 'closed_account_active',
      filedDate: '2026-11-28',
      referenceNumber: 'DEMO-CIBIL-2026-8841',
      status: 'under_review',
      resolutionNotes:
        'Fictional demo dispute: submitted Aug 2026 NOC asking bureau/lender to update status from active to closed.',
      dataSource: 'demo',
    });
  }

  // Snapshot 2 — Newer (2026-12-16, CIBIL, fictional score 708)
  const snap2 = createSnapshotWithChildren(userId, {
    bureau: 'CIBIL',
    reportDate: '2026-12-16',
    score: 708,
    scoreSource: 'demo_fictional',
    dataSource: 'demo',
    remarks:
      'Fictional demo snapshot #2 dated on RBI 16th reference date. Demonstrates confirmed vs unresolved verification outcomes.',
    accounts: [
      {
        externalReference: 'CC-DEMO-01',
        accountType: 'credit_card',
        lenderName: 'HDFC Regalia Card (Demo)',
        ownershipStatus: 'individual',
        accountStatus: 'active',
        creditLimit: 120000,
        outstandingBalance: 33600,
        totalDue: 33600,
        minimumDue: 1680,
        overdueAmount: 0,
        dueDate: '2026-12-18',
        openedDate: '2022-04-10',
        paymentHistory: '000,000,000,000',
        notes: 'Balance reduced to ₹33,600 (28%) — utilization improvement CONFIRMED in newer report.',
      },
      {
        externalReference: 'CC-DEMO-02',
        accountType: 'credit_card',
        lenderName: 'ICICI Coral Card (Demo)',
        ownershipStatus: 'individual',
        accountStatus: 'active',
        creditLimit: 80000,
        outstandingBalance: 11200,
        totalDue: 11200,
        minimumDue: 560,
        overdueAmount: 0,
        dueDate: '2026-12-22',
        openedDate: '2021-01-15',
        paymentHistory: '000,000,000,000',
        notes: 'Remains at 14% utilization.',
      },
      {
        externalReference: 'PL-DEMO-01',
        accountType: 'personal_loan',
        lenderName: 'Axis Personal Loan (Demo)',
        ownershipStatus: 'individual',
        accountStatus: 'overdue',
        creditLimit: null,
        outstandingBalance: 230800,
        totalDue: 14200,
        minimumDue: null,
        overdueAmount: 14200,
        dueDate: '2026-12-05',
        openedDate: '2024-06-01',
        paymentHistory: '030,000,030,000',
        notes: 'Overdue amount still reported — case stays UNRESOLVED.',
      },
      {
        externalReference: 'CD-DEMO-01',
        accountType: 'consumer_durable_loan',
        lenderName: 'Bajaj Finserv CD Loan (Demo)',
        ownershipStatus: 'individual',
        accountStatus: 'active',
        creditLimit: null,
        outstandingBalance: 0,
        totalDue: 0,
        minimumDue: null,
        overdueAmount: 0,
        openedDate: '2025-02-12',
        paymentHistory: '000,000,000,000',
        userMarkedClosed: true,
        notes: 'Still shows active while dispute DEMO-CIBIL-2026-8841 is under review.',
      },
    ],
    enquiries: [
      {
        lenderName: 'Unknown NBFC Finance (Demo)',
        enquiryType: 'personal_loan',
        enquiryDate: '2026-10-22',
        recognitionStatus: 'unrecognized',
      },
      {
        lenderName: 'Kotak Mahindra Bank (Demo)',
        enquiryType: 'personal_loan',
        enquiryDate: '2026-10-12',
        recognitionStatus: 'recognized',
      },
      {
        lenderName: 'IndusInd Bank (Demo)',
        enquiryType: 'credit_card',
        enquiryDate: '2026-09-28',
        recognitionStatus: 'recognized',
      },
    ],
  });

  // Run verification comparison between snap1 and snap2
  const raw2 = getSnapshotRawRecords(snap2.id);
  const casesBeforeCompare = listCasesByUser(userId);
  const comparison = compareSnapshots({
    previousSnapshot: snap1,
    previousAccounts: raw1.accounts,
    previousEnquiries: raw1.enquiries,
    newerSnapshot: snap2,
    newerAccounts: raw2.accounts,
    newerEnquiries: raw2.enquiries,
    existingCases: casesBeforeCompare,
    thresholdPercent: 30,
  });

  // Persist verification evidence (updates cardUtilCase -> confirmed, overdueCase -> unresolved, closedCase -> unresolved, etc.)
  recordComparisonVerifications({
    userId,
    previousSnapshotId: snap1.id,
    newerSnapshotId: snap2.id,
    caseEvaluations: comparison.caseEvaluations,
    applyToCases: true,
  });

  // Now add a post-snapshot-2 action on the unrecognized enquiry so Priya also has
  // a live "awaiting_report" case waiting on the NEXT reporting cycle.
  if (unrecEnqCase) {
    addCaseActionForUser(
      unrecEnqCase.id,
      userId,
      {
        actionType: 'contacted_lender',
        description: 'Sent written verification email asking Unknown NBFC Finance (Demo) to confirm source of enquiry.',
        actionDate: '2026-12-18',
        status: 'reported_complete',
        notes: 'Awaiting written reply and a newer report after the next reporting reference date.',
      },
      'awaiting_report',
      estimateNextRecheckDate('2026-12-18')
    );
  }

  return {
    persona: 'Priya Sharma (fictional demo borrower, age 29, Mumbai region)',
    snapshotsLoaded: 2,
    previousSnapshotId: snap1.id,
    newerSnapshotId: snap2.id,
    casesCount: listCasesByUser(userId).length,
    comparisonSummary: {
      confirmed: comparison.caseEvaluations.filter((c) => c.verificationStatus === 'confirmed').length,
      unresolved: comparison.caseEvaluations.filter((c) => c.verificationStatus === 'unresolved').length,
      awaitingReport: 1,
    },
    disclaimer:
      'All demo data is completely fictional and for demonstration purposes only. Not connected to any real credit bureau.',
  };
}

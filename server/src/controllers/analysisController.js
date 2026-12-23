import { getLatestSnapshotByUser, getSnapshotByIdForUser, getSnapshotRawRecords } from '../repositories/snapshotRepo.js';
import { listCasesByUser } from '../repositories/caseRepo.js';
import { listDisputesByUser } from '../repositories/disputeRepo.js';
import { listVerificationsByUser } from '../repositories/verificationRepo.js';
import { analyzeSnapshot } from '../services/analysis/profileAnalysisService.js';
import { calculateUtilization, simulateUtilizationChange } from '../services/analysis/utilizationService.js';
import { buildProfileFactors } from '../services/analysis/factorService.js';
import { REPORTING_REGULATION_META } from '../services/verification/reportingCycleService.js';
import { rupeesToPaise } from '../utils/money.js';
import { notFound } from '../utils/errors.js';

function resolveTargetSnapshot(req) {
  const rawId = req.query.snapshotId;
  if (rawId) {
    const id = Number(rawId);
    const snap = getSnapshotByIdForUser(id, req.user.id);
    if (!snap) throw notFound('Requested snapshot not found.');
    return snap;
  }
  return getLatestSnapshotByUser(req.user.id);
}

export function getOverview(req, res) {
  const snapshot = resolveTargetSnapshot(req);
  const raw = snapshot ? getSnapshotRawRecords(snapshot.id) : { accounts: [], enquiries: [] };
  const threshold = req.user.utilization_threshold || 30;
  const analysis = analyzeSnapshot(snapshot, raw.accounts, raw.enquiries, threshold);

  const cases = listCasesByUser(req.user.id);
  const openCases = cases.filter((c) => c.status !== 'confirmed');
  const confirmedCases = cases.filter((c) => c.status === 'confirmed');
  const unresolvedCases = cases.filter((c) => c.status === 'unresolved');
  const awaitingCases = cases.filter(
    (c) => c.status === 'awaiting_report' || c.status === 'action_reported_complete'
  );
  const highestPriorityCase = openCases[0] || null;

  const disputes = listDisputesByUser(req.user.id);
  const verifications = listVerificationsByUser(req.user.id);

  res.status(200).json({
    success: true,
    data: {
      analysis,
      caseSummary: {
        total: cases.length,
        openCount: openCases.length,
        confirmedCount: confirmedCases.length,
        unresolvedCount: unresolvedCases.length,
        awaitingReportCount: awaitingCases.length,
        highestPriorityCase,
      },
      disputeCount: disputes.length,
      latestVerification: verifications[0] || null,
      reportingRegulation: REPORTING_REGULATION_META,
    },
  });
}

export function getUtilization(req, res) {
  const snapshot = resolveTargetSnapshot(req);
  const raw = snapshot ? getSnapshotRawRecords(snapshot.id) : { accounts: [] };
  const threshold = req.user.utilization_threshold || 30;
  const utilization = calculateUtilization(raw.accounts, threshold);

  res.status(200).json({
    success: true,
    data: {
      snapshotId: snapshot?.id ?? null,
      bureau: snapshot?.bureau ?? null,
      reportDate: snapshot?.report_date ?? null,
      utilization,
    },
  });
}

export function getFactors(req, res) {
  const snapshot = resolveTargetSnapshot(req);
  const raw = snapshot ? getSnapshotRawRecords(snapshot.id) : { accounts: [], enquiries: [] };
  const threshold = req.user.utilization_threshold || 30;
  const factors = buildProfileFactors(snapshot, raw.accounts, raw.enquiries, threshold);

  res.status(200).json({
    success: true,
    data: {
      snapshotId: snapshot?.id ?? null,
      bureau: snapshot?.bureau ?? null,
      reportDate: snapshot?.report_date ?? null,
      dataSource: snapshot?.data_source ?? null,
      factors,
      disclaimer:
        'Each factor separates established facts from your supplied report, transparent rule inferences, and unknowns.',
    },
  });
}

export function simulateUtilization(req, res) {
  const { snapshotId, thresholdPercent, plannedPayments } = req.validatedBody;
  const snapshot = snapshotId
    ? getSnapshotByIdForUser(snapshotId, req.user.id)
    : getLatestSnapshotByUser(req.user.id);
  if (!snapshot) {
    throw notFound('Add a report snapshot before running a utilization simulation.');
  }
  const raw = getSnapshotRawRecords(snapshot.id);
  const threshold = thresholdPercent ?? req.user.utilization_threshold ?? 30;
  const normalizedPayments = plannedPayments.map((p) => ({
    accountId: p.accountId,
    externalReference: p.externalReference,
    paymentPaise: rupeesToPaise(p.paymentAmount),
  }));

  const result = simulateUtilizationChange(raw.accounts, normalizedPayments, threshold);
  res.status(200).json({
    success: true,
    data: {
      snapshotId: snapshot.id,
      bureau: snapshot.bureau,
      reportDate: snapshot.report_date,
      ...result,
    },
  });
}

import { parseIdParam } from '../middleware/validate.js';
import { badRequest, notFound } from '../utils/errors.js';
import {
  getSnapshotByIdForUser,
  getSnapshotRawRecords,
  listSnapshotsByUser,
} from '../repositories/snapshotRepo.js';
import { listCasesByUser } from '../repositories/caseRepo.js';
import {
  listVerificationsByUser,
  recordComparisonVerifications,
} from '../repositories/verificationRepo.js';
import { compareSnapshots } from '../services/verification/comparisonService.js';

export function compareSnapshot(req, res) {
  const newerSnapshotId = parseIdParam(req.params.id, 'snapshot id');
  const newerSnapshot = getSnapshotByIdForUser(newerSnapshotId, req.user.id);
  if (!newerSnapshot) {
    throw notFound('Target report snapshot not found.');
  }

  let previousSnapshot = null;
  if (req.validatedBody.previousSnapshotId) {
    previousSnapshot = getSnapshotByIdForUser(req.validatedBody.previousSnapshotId, req.user.id);
    if (!previousSnapshot) {
      throw notFound('Previous report snapshot not found.');
    }
    if (previousSnapshot.id === newerSnapshot.id) {
      throw badRequest('Choose two different snapshots to compare.');
    }
  } else {
    // Auto-select the immediately preceding snapshot belonging to this user
    const all = listSnapshotsByUser(req.user.id);
    const other = all.find((s) => s.id !== newerSnapshot.id && s.report_date <= newerSnapshot.report_date);
    if (!other) {
      throw badRequest(
        'No earlier report snapshot is available to compare against. Add a second snapshot first.',
        undefined,
        'NO_PREVIOUS_SNAPSHOT'
      );
    }
    previousSnapshot = getSnapshotByIdForUser(other.id, req.user.id);
  }

  const prevRaw = getSnapshotRawRecords(previousSnapshot.id);
  const nextRaw = getSnapshotRawRecords(newerSnapshot.id);
  const existingCases = listCasesByUser(req.user.id);

  const comparison = compareSnapshots({
    previousSnapshot,
    previousAccounts: prevRaw.accounts,
    previousEnquiries: prevRaw.enquiries,
    newerSnapshot,
    newerAccounts: nextRaw.accounts,
    newerEnquiries: nextRaw.enquiries,
    existingCases,
    thresholdPercent: req.user.utilization_threshold || 30,
  });

  const applyToCases = req.validatedBody.applyToCases !== false;
  const savedVerifications = recordComparisonVerifications({
    userId: req.user.id,
    previousSnapshotId: previousSnapshot.id,
    newerSnapshotId: newerSnapshot.id,
    caseEvaluations: comparison.caseEvaluations,
    applyToCases,
  });

  res.status(200).json({
    success: true,
    data: {
      comparison,
      savedVerificationsCount: savedVerifications.length,
      appliedToCases: applyToCases,
    },
  });
}

export function listVerifications(req, res) {
  const verifications = listVerificationsByUser(req.user.id);
  res.status(200).json({
    success: true,
    data: { verifications },
  });
}

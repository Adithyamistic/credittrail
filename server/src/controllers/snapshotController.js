import { parseIdParam } from '../middleware/validate.js';
import { notFound } from '../utils/errors.js';
import {
  createSnapshotWithChildren,
  deleteSnapshotForUser,
  getSnapshotByIdForUser,
  getSnapshotRawRecords,
  listSnapshotsByUser,
} from '../repositories/snapshotRepo.js';
import { upsertCasesFromRecommendations } from '../repositories/caseRepo.js';
import { generateRecommendations } from '../services/recommendations/recommendationEngine.js';
import { analyzeSnapshot } from '../services/analysis/profileAnalysisService.js';

export function listSnapshots(req, res) {
  const snapshots = listSnapshotsByUser(req.user.id);
  res.status(200).json({
    success: true,
    data: { snapshots },
  });
}

export function createSnapshot(req, res) {
  const snapshot = createSnapshotWithChildren(req.user.id, {
    ...req.validatedBody,
    dataSource: 'manual',
    scoreSource: req.validatedBody.scoreSource || 'user_entered',
  });

  // Immediately run deterministic recommendation engine for the new snapshot
  const raw = getSnapshotRawRecords(snapshot.id);
  const recs = generateRecommendations({
    snapshot,
    accounts: raw.accounts,
    enquiries: raw.enquiries,
    thresholdPercent: req.user.utilization_threshold || 30,
  });
  const caseIds = upsertCasesFromRecommendations(req.user.id, recs);
  const analysis = analyzeSnapshot(
    snapshot,
    raw.accounts,
    raw.enquiries,
    req.user.utilization_threshold || 30
  );

  res.status(201).json({
    success: true,
    data: {
      snapshot,
      analysis,
      generatedCasesCount: caseIds.length,
    },
  });
}

export function getSnapshot(req, res) {
  const snapshotId = parseIdParam(req.params.id, 'snapshot id');
  const snapshot = getSnapshotByIdForUser(snapshotId, req.user.id);
  if (!snapshot) {
    throw notFound('Report snapshot not found.');
  }
  const raw = getSnapshotRawRecords(snapshot.id);
  const analysis = analyzeSnapshot(
    snapshot,
    raw.accounts,
    raw.enquiries,
    req.user.utilization_threshold || 30
  );
  res.status(200).json({
    success: true,
    data: { snapshot, analysis },
  });
}

export function deleteSnapshot(req, res) {
  const snapshotId = parseIdParam(req.params.id, 'snapshot id');
  const result = deleteSnapshotForUser(snapshotId, req.user.id);
  if (result.changes === 0) {
    throw notFound('Report snapshot not found.');
  }
  res.status(200).json({
    success: true,
    data: { deleted: true, snapshotId },
  });
}

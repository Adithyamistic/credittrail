import { parseIdParam } from '../middleware/validate.js';
import { badRequest, notFound } from '../utils/errors.js';
import {
  addCaseActionForUser,
  getCaseByIdForUser,
  getCaseHistoryForUser,
  listCasesByUser,
  updateCaseStatusForUser,
} from '../repositories/caseRepo.js';
import { estimateNextRecheckDate } from '../services/verification/reportingCycleService.js';

export function listCases(req, res) {
  const cases = listCasesByUser(req.user.id, req.validatedQuery || {});
  res.status(200).json({
    success: true,
    data: {
      cases,
      prioritizationNote:
        'Cases are ordered by CreditTrail workflow priority (severity, urgency, confidence, and category band). This is NOT a bureau scoring formula.',
    },
  });
}

export function getCase(req, res) {
  const caseId = parseIdParam(req.params.id, 'case id');
  const item = getCaseByIdForUser(caseId, req.user.id);
  if (!item) throw notFound('Case not found.');
  res.status(200).json({
    success: true,
    data: { case: item },
  });
}

export function updateCase(req, res) {
  const caseId = parseIdParam(req.params.id, 'case id');
  const existing = getCaseByIdForUser(caseId, req.user.id);
  if (!existing) throw notFound('Case not found.');

  // CRITICAL INVARIANT: "Proof, not checkboxes."
  // A user cannot manually force a case to `confirmed` without a newer report comparison.
  if (req.validatedBody.status === 'confirmed' && existing.status !== 'confirmed') {
    throw badRequest(
      'Cases cannot be manually marked confirmed. Add a newer report snapshot and run comparison to verify whether the issue changed.',
      undefined,
      'PROOF_REQUIRED'
    );
  }

  const updated = updateCaseStatusForUser(caseId, req.user.id, {
    status: req.validatedBody.status,
  });

  if (req.validatedBody.note) {
    const today = new Date().toISOString().slice(0, 10);
    addCaseActionForUser(caseId, req.user.id, {
      actionType: 'note',
      description: req.validatedBody.note,
      actionDate: today,
      status: 'recorded',
      notes: '',
    });
  }

  res.status(200).json({
    success: true,
    data: {
      case: getCaseByIdForUser(caseId, req.user.id) || updated,
      note: 'User-reported status updated. Independent verification still requires comparing a newer report snapshot.',
    },
  });
}

export function addCaseAction(req, res) {
  const caseId = parseIdParam(req.params.id, 'case id');
  const body = req.validatedBody;

  let nextStatus = null;
  let recheckMeta = null;

  if (body.actionType === 'planned') {
    nextStatus = 'action_planned';
  } else if (body.actionType === 'started') {
    nextStatus = 'action_planned';
  } else if (
    body.actionType === 'payment_recorded' ||
    body.actionType === 'completed_reported' ||
    body.actionType === 'dispute_filed' ||
    body.actionType === 'contacted_lender'
  ) {
    // NEVER mark as confirmed automatically!
    nextStatus =
      body.status === 'reported_complete' ? 'awaiting_report' : 'action_reported_complete';
    recheckMeta = estimateNextRecheckDate(body.actionDate);
  }

  const updated = addCaseActionForUser(caseId, req.user.id, body, nextStatus, recheckMeta);
  if (!updated) throw notFound('Case not found.');

  res.status(201).json({
    success: true,
    data: {
      case: updated,
      verificationNotice:
        'Action recorded. CreditTrail does NOT automatically mark this case confirmed — upload/enter a newer report snapshot after the next reporting cycle to verify.',
      ...(recheckMeta ? { estimatedRecheck: recheckMeta } : {}),
    },
  });
}

export function getCaseHistory(req, res) {
  const caseId = parseIdParam(req.params.id, 'case id');
  const history = getCaseHistoryForUser(caseId, req.user.id);
  if (!history) throw notFound('Case not found.');
  res.status(200).json({
    success: true,
    data: history,
  });
}

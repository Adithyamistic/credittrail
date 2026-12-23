import { parseIdParam } from '../middleware/validate.js';
import { notFound } from '../utils/errors.js';
import {
  createDisputeForUser,
  getDisputeByIdForUser,
  listDisputesByUser,
  updateDisputeForUser,
} from '../repositories/disputeRepo.js';
import { generateDisputeLetter } from '../services/disputes/disputeService.js';

export function listDisputes(req, res) {
  const disputes = listDisputesByUser(req.user.id);
  res.status(200).json({
    success: true,
    data: {
      disputes,
      timelineNote:
        '30-calendar-day tracking aid references RBI/2023-24/72 (Oct 26, 2023). Informational only — CreditTrail does not declare legal violations or compensation entitlements.',
    },
  });
}

export function createDispute(req, res) {
  const result = createDisputeForUser(req.user.id, {
    ...req.validatedBody,
    dataSource: 'manual',
  });
  if (result?.error === 'CASE_NOT_FOUND') {
    throw notFound('Linked case not found.');
  }
  res.status(201).json({
    success: true,
    data: { dispute: result },
  });
}

export function updateDispute(req, res) {
  const disputeId = parseIdParam(req.params.id, 'dispute id');
  const updated = updateDisputeForUser(disputeId, req.user.id, req.validatedBody);
  if (!updated) throw notFound('Dispute record not found.');
  res.status(200).json({
    success: true,
    data: { dispute: updated },
  });
}

export function getDisputeLetter(req, res) {
  const disputeId = parseIdParam(req.params.id, 'dispute id');
  const dispute = getDisputeByIdForUser(disputeId, req.user.id);
  if (!dispute) throw notFound('Dispute record not found.');
  const letter = generateDisputeLetter(dispute, req.user.name);
  res.status(200).json({
    success: true,
    data: { disputeId: dispute.id, letter },
  });
}

import { clearSessionCookie } from '../middleware/auth.js';
import { deleteUserAccount, getUserConsents } from '../repositories/userRepo.js';
import { getSnapshotByIdForUser, listSnapshotsByUser } from '../repositories/snapshotRepo.js';
import { listCasesByUser, getCaseByIdForUser } from '../repositories/caseRepo.js';
import { listDisputesByUser } from '../repositories/disputeRepo.js';
import { listPaymentsByUser } from '../repositories/paymentRepo.js';
import { listVerificationsByUser } from '../repositories/verificationRepo.js';

export function exportUserData(req, res) {
  const userId = req.user.id;
  const snapshots = listSnapshotsByUser(userId).map((s) =>
    getSnapshotByIdForUser(s.id, userId)
  );
  const cases = listCasesByUser(userId).map((c) => getCaseByIdForUser(c.id, userId));

  const payload = {
    exportedAt: new Date().toISOString(),
    application: 'CreditTrail',
    notice:
      'User-supplied and/or fictional demo data. Not connected to live credit bureaus. No card numbers, CVV, PIN, OTP, PAN, or Aadhaar are stored.',
    user: req.user,
    consents: getUserConsents(userId),
    snapshots,
    cases,
    disputes: listDisputesByUser(userId),
    payments: listPaymentsByUser(userId),
    verifications: listVerificationsByUser(userId),
  };

  res.setHeader('Content-Disposition', 'attachment; filename="credittrail-export.json"');
  res.status(200).json(payload);
}

export function deleteAccount(req, res) {
  deleteUserAccount(req.user.id);
  clearSessionCookie(res);
  res.status(200).json({
    success: true,
    data: {
      deleted: true,
      message: 'Your account and all associated records have been permanently deleted.',
    },
  });
}

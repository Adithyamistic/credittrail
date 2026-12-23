import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimit.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { loginSchema, registerSchema, updateProfileSchema } from '../validators/authValidators.js';
import {
  compareSnapshotSchema,
  createSnapshotSchema,
  simulateUtilizationSchema,
} from '../validators/snapshotValidators.js';
import {
  addCaseActionSchema,
  listCasesQuerySchema,
  updateCaseSchema,
} from '../validators/caseValidators.js';
import {
  createDisputeSchema,
  createPaymentSchema,
  updateDisputeSchema,
} from '../validators/disputeValidators.js';

import * as authController from '../controllers/authController.js';
import * as profileController from '../controllers/profileController.js';
import * as snapshotController from '../controllers/snapshotController.js';
import * as analysisController from '../controllers/analysisController.js';
import * as caseController from '../controllers/caseController.js';
import * as verificationController from '../controllers/verificationController.js';
import * as disputeController from '../controllers/disputeController.js';
import * as paymentController from '../controllers/paymentController.js';
import * as demoController from '../controllers/demoController.js';
import * as dataController from '../controllers/dataController.js';

const router = Router();

// Health check
router.get('/health', (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      service: 'CreditTrail API',
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
  });
});

// Auth routes
router.post('/auth/register', authRateLimiter, validateBody(registerSchema), authController.register);
router.post('/auth/login', authRateLimiter, validateBody(loginSchema), authController.login);
router.post('/auth/logout', authController.logout);
router.get('/auth/me', requireAuth, authController.me);

// Protected routes below
router.use(requireAuth);

// Profile
router.get('/profile', profileController.getProfile);
router.put('/profile', validateBody(updateProfileSchema), profileController.updateProfile);

// Snapshots
router.get('/snapshots', snapshotController.listSnapshots);
router.post('/snapshots', validateBody(createSnapshotSchema), snapshotController.createSnapshot);
router.get('/snapshots/:id', snapshotController.getSnapshot);
router.delete('/snapshots/:id', snapshotController.deleteSnapshot);
router.post(
  '/snapshots/:id/compare',
  validateBody(compareSnapshotSchema),
  verificationController.compareSnapshot
);

// Analysis
router.get('/analysis/overview', analysisController.getOverview);
router.get('/analysis/utilization', analysisController.getUtilization);
router.get('/analysis/factors', analysisController.getFactors);
router.post(
  '/analysis/simulate-utilization',
  validateBody(simulateUtilizationSchema),
  analysisController.simulateUtilization
);

// Cases
router.get('/cases', validateQuery(listCasesQuerySchema), caseController.listCases);
router.get('/cases/:id', caseController.getCase);
router.patch('/cases/:id', validateBody(updateCaseSchema), caseController.updateCase);
router.post('/cases/:id/actions', validateBody(addCaseActionSchema), caseController.addCaseAction);
router.get('/cases/:id/history', caseController.getCaseHistory);

// Verifications
router.get('/verifications', verificationController.listVerifications);

// Disputes
router.get('/disputes', disputeController.listDisputes);
router.post('/disputes', validateBody(createDisputeSchema), disputeController.createDispute);
router.patch('/disputes/:id', validateBody(updateDisputeSchema), disputeController.updateDispute);
router.get('/disputes/:id/letter', disputeController.getDisputeLetter);

// Payments (supporting planner/history)
router.get('/payments', paymentController.listPayments);
router.post('/payments', validateBody(createPaymentSchema), paymentController.createPayment);

// Demo
router.post('/demo/load', demoController.loadDemo);

// Privacy & data management
router.get('/export', dataController.exportUserData);
router.delete('/account', dataController.deleteAccount);

export default router;

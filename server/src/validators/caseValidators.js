import { z } from 'zod';
import { isValidIsoDate } from '../utils/dates.js';

export const updateCaseSchema = z.object({
  status: z.enum([
    'open',
    'action_planned',
    'action_reported_complete',
    'awaiting_report',
    'confirmed',
    'unresolved',
    'needs_manual_review',
  ]),
  note: z.string().trim().max(500).optional(),
});

export const addCaseActionSchema = z.object({
  actionType: z.enum([
    'planned',
    'started',
    'payment_recorded',
    'contacted_lender',
    'dispute_filed',
    'verified_documents',
    'completed_reported',
    'note',
  ]),
  description: z.string().trim().min(3, 'Enter a short description of the action.').max(400),
  actionDate: z.string().trim().refine(isValidIsoDate, 'Action date must be YYYY-MM-DD.'),
  status: z
    .enum(['planned', 'in_progress', 'reported_complete', 'recorded'])
    .optional()
    .default('recorded'),
  notes: z.string().trim().max(600).optional().default(''),
});

export const listCasesQuerySchema = z.object({
  status: z
    .enum([
      'open',
      'action_planned',
      'action_reported_complete',
      'awaiting_report',
      'confirmed',
      'unresolved',
      'needs_manual_review',
    ])
    .optional(),
  severity: z.enum(['critical', 'high', 'medium', 'low', 'info']).optional(),
});

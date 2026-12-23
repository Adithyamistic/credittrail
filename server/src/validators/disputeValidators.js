import { z } from 'zod';
import { isValidIsoDate } from '../utils/dates.js';

const optionalIsoDate = z
  .union([z.string(), z.null(), z.undefined()])
  .optional()
  .transform((v) => {
    if (v === null || v === undefined) return null;
    const t = v.trim();
    return t === '' ? null : t;
  })
  .refine((v) => v === null || isValidIsoDate(v), 'Date must be YYYY-MM-DD.');

export const createDisputeSchema = z.object({
  caseId: z.number().int().positive().optional().nullable(),
  bureau: z.enum(['CIBIL', 'Experian', 'Equifax', 'CRIF High Mark', 'Lender']),
  lenderName: z.string().trim().max(120).optional().default(''),
  disputeType: z.enum([
    'account_not_recognized',
    'incorrect_balance',
    'incorrect_account_status',
    'duplicate_account',
    'incorrect_ownership',
    'closed_account_active',
    'incorrect_payment_history',
    'unrecognized_enquiry',
    'other',
  ]),
  filedDate: optionalIsoDate,
  referenceNumber: z.string().trim().max(100).optional().default(''),
  status: z
    .enum(['draft', 'filed', 'under_review', 'response_received', 'resolved', 'rejected', 'escalated'])
    .optional(),
  responseDate: optionalIsoDate,
  resolutionNotes: z.string().trim().max(1000).optional().default(''),
});

export const updateDisputeSchema = z.object({
  bureau: z.enum(['CIBIL', 'Experian', 'Equifax', 'CRIF High Mark', 'Lender']).optional(),
  lenderName: z.string().trim().max(120).optional(),
  disputeType: z
    .enum([
      'account_not_recognized',
      'incorrect_balance',
      'incorrect_account_status',
      'duplicate_account',
      'incorrect_ownership',
      'closed_account_active',
      'incorrect_payment_history',
      'unrecognized_enquiry',
      'other',
    ])
    .optional(),
  filedDate: optionalIsoDate,
  referenceNumber: z.string().trim().max(100).optional(),
  status: z
    .enum(['draft', 'filed', 'under_review', 'response_received', 'resolved', 'rejected', 'escalated'])
    .optional(),
  responseDate: optionalIsoDate,
  resolutionNotes: z.string().trim().max(1000).optional(),
});

export const createPaymentSchema = z.object({
  accountId: z.number().int().positive().optional().nullable(),
  lenderName: z.string().trim().min(1, 'Lender name is required.').max(120),
  accountType: z.string().trim().max(60).optional().default('credit_card'),
  amount: z.union([z.number(), z.string()]).refine((v) => {
    const n = Number(String(v).replaceAll(',', ''));
    return Number.isFinite(n) && n >= 0 && n <= 100000000;
  }, 'Amount must be a valid non-negative number.'),
  totalDue: z.union([z.number(), z.string(), z.null(), z.undefined()]).optional(),
  minimumDue: z.union([z.number(), z.string(), z.null(), z.undefined()]).optional(),
  dueDate: optionalIsoDate,
  paymentDate: z.string().trim().refine(isValidIsoDate, 'Payment date must be YYYY-MM-DD.'),
  paymentStatus: z.enum(['paid_full', 'paid_partial', 'paid_minimum', 'scheduled', 'missed']),
  notes: z.string().trim().max(500).optional().default(''),
});

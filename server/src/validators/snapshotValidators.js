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
  .refine((v) => v === null || isValidIsoDate(v), 'Use YYYY-MM-DD date format.');

const optionalMoney = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .optional()
  .transform((v) => {
    if (v === '' || v === null || v === undefined) return null;
    return v;
  })
  .refine((v) => {
    if (v === null) return true;
    const str = String(v).trim().replaceAll(',', '');
    if (!/^\d+(?:\.\d{1,2})?$/.test(str)) return false;
    const num = Number(str);
    return Number.isFinite(num) && num >= 0 && num <= 1000000000;
  }, 'Enter a non-negative amount with at most 2 decimal places.');

export const accountInputSchema = z.object({
  externalReference: z.string().trim().max(80).optional().default(''),
  accountType: z.enum([
    'credit_card',
    'personal_loan',
    'home_loan',
    'auto_loan',
    'education_loan',
    'consumer_durable_loan',
    'gold_loan',
    'other',
  ]),
  lenderName: z.string().trim().min(2, 'Lender name is required.').max(120),
  ownershipStatus: z
    .enum(['individual', 'joint', 'guarantor', 'authorized_user', 'not_mine', 'unknown'])
    .optional()
    .default('individual'),
  accountStatus: z
    .enum(['active', 'closed', 'overdue', 'settled', 'written_off', 'unknown'])
    .optional()
    .default('active'),
  creditLimit: optionalMoney,
  outstandingBalance: optionalMoney,
  totalDue: optionalMoney,
  minimumDue: optionalMoney,
  overdueAmount: optionalMoney,
  dueDate: optionalIsoDate,
  openedDate: optionalIsoDate,
  closedDate: optionalIsoDate,
  paymentHistory: z.string().trim().max(240).optional().default(''),
  userMarkedClosed: z.boolean().optional().default(false),
  userMarkedNotMine: z.boolean().optional().default(false),
  notes: z.string().trim().max(500).optional().default(''),
});

export const enquiryInputSchema = z.object({
  lenderName: z.string().trim().max(120).optional().default(''),
  enquiryType: z.string().trim().max(60).optional().default('unknown'),
  enquiryDate: z.string().trim().refine(isValidIsoDate, 'Enquiry date must be YYYY-MM-DD.'),
  recognitionStatus: z
    .enum(['recognized', 'unrecognized', 'unsure'])
    .optional()
    .default('recognized'),
});

export const createSnapshotSchema = z.object({
  bureau: z.enum(['CIBIL', 'Experian', 'Equifax', 'CRIF High Mark']),
  reportDate: z.string().trim().refine(isValidIsoDate, 'Report date must be YYYY-MM-DD.'),
  score: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .optional()
    .transform((v) => (v === '' || v === null || v === undefined ? null : Number(v)))
    .refine(
      (v) => v === null || (Number.isInteger(v) && v >= 300 && v <= 900),
      'Score must be an integer between 300 and 900, or left blank.'
    ),
  scoreSource: z.string().trim().max(60).optional(),
  remarks: z.string().trim().max(500).optional().default(''),
  accounts: z.array(accountInputSchema).max(50).optional().default([]),
  enquiries: z.array(enquiryInputSchema).max(100).optional().default([]),
});

export const compareSnapshotSchema = z.object({
  previousSnapshotId: z.number().int().positive().optional(),
  applyToCases: z.boolean().optional().default(true),
});

export const simulateUtilizationSchema = z.object({
  snapshotId: z.number().int().positive().optional(),
  thresholdPercent: z.number().int().min(5).max(90).optional(),
  plannedPayments: z
    .array(
      z.object({
        accountId: z.number().int().positive().optional(),
        externalReference: z.string().trim().optional(),
        paymentAmount: z.union([z.number(), z.string()]).refine((v) => {
          const n = Number(String(v).replaceAll(',', ''));
          return Number.isFinite(n) && n >= 0 && n <= 100000000;
        }, 'Payment amount must be a valid non-negative number.'),
      })
    )
    .max(30),
});

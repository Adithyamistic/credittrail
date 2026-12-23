/**
 * CreditTrail SQLite schema.
 *
 * Monetary values are stored in INTEGER paise (₹1 = 100 paise).
 * No actual card numbers, CVV, PIN, OTP, bank passwords, PAN, or Aadhaar are stored.
 */
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  goal TEXT DEFAULT '',
  city_region TEXT DEFAULT '',
  is_demo_user INTEGER NOT NULL DEFAULT 0,
  utilization_threshold INTEGER NOT NULL DEFAULT 30,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS consents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  consent_version TEXT NOT NULL,
  accepted_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE(user_id, consent_version)
);

CREATE TABLE IF NOT EXISTS report_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  bureau TEXT NOT NULL CHECK (bureau IN ('CIBIL', 'Experian', 'Equifax', 'CRIF High Mark')),
  report_date TEXT NOT NULL,
  score INTEGER CHECK (score IS NULL OR (score >= 300 AND score <= 900)),
  score_source TEXT NOT NULL DEFAULT 'user_entered',
  data_source TEXT NOT NULL DEFAULT 'manual' CHECK (data_source IN ('manual', 'demo')),
  remarks TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_snapshots_user_date
  ON report_snapshots(user_id, report_date DESC, id DESC);

CREATE TABLE IF NOT EXISTS credit_accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  snapshot_id INTEGER NOT NULL,
  external_reference TEXT DEFAULT '',
  account_type TEXT NOT NULL CHECK (account_type IN (
    'credit_card', 'personal_loan', 'home_loan', 'auto_loan',
    'education_loan', 'consumer_durable_loan', 'gold_loan', 'other'
  )),
  lender_name TEXT NOT NULL,
  ownership_status TEXT NOT NULL DEFAULT 'individual' CHECK (ownership_status IN (
    'individual', 'joint', 'guarantor', 'authorized_user', 'not_mine', 'unknown'
  )),
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN (
    'active', 'closed', 'overdue', 'settled', 'written_off', 'unknown'
  )),
  credit_limit_paise INTEGER CHECK (credit_limit_paise IS NULL OR credit_limit_paise >= 0),
  outstanding_balance_paise INTEGER CHECK (outstanding_balance_paise IS NULL OR outstanding_balance_paise >= 0),
  total_due_paise INTEGER CHECK (total_due_paise IS NULL OR total_due_paise >= 0),
  minimum_due_paise INTEGER CHECK (minimum_due_paise IS NULL OR minimum_due_paise >= 0),
  overdue_amount_paise INTEGER CHECK (overdue_amount_paise IS NULL OR overdue_amount_paise >= 0),
  due_date TEXT,
  opened_date TEXT,
  closed_date TEXT,
  payment_history TEXT DEFAULT '',
  user_marked_closed INTEGER NOT NULL DEFAULT 0,
  user_marked_not_mine INTEGER NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (snapshot_id) REFERENCES report_snapshots(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_accounts_snapshot
  ON credit_accounts(snapshot_id);

CREATE TABLE IF NOT EXISTS payment_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  account_id INTEGER,
  lender_name TEXT NOT NULL DEFAULT '',
  account_type TEXT NOT NULL DEFAULT 'credit_card',
  amount_paise INTEGER NOT NULL CHECK (amount_paise >= 0),
  total_due_paise INTEGER CHECK (total_due_paise IS NULL OR total_due_paise >= 0),
  minimum_due_paise INTEGER CHECK (minimum_due_paise IS NULL OR minimum_due_paise >= 0),
  due_date TEXT,
  payment_date TEXT NOT NULL,
  payment_status TEXT NOT NULL CHECK (payment_status IN ('paid_full', 'paid_partial', 'paid_minimum', 'scheduled', 'missed')),
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (account_id) REFERENCES credit_accounts(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_payments_user_date
  ON payment_records(user_id, payment_date DESC);

CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  snapshot_id INTEGER NOT NULL,
  lender_name TEXT NOT NULL DEFAULT '',
  enquiry_type TEXT NOT NULL DEFAULT 'unknown',
  enquiry_date TEXT NOT NULL,
  recognition_status TEXT NOT NULL DEFAULT 'recognized' CHECK (recognition_status IN ('recognized', 'unrecognized', 'unsure')),
  FOREIGN KEY (snapshot_id) REFERENCES report_snapshots(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_enquiries_snapshot
  ON enquiries(snapshot_id);

CREATE TABLE IF NOT EXISTS cases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  rule_code TEXT NOT NULL,
  dedupe_key TEXT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  why_it_matters TEXT NOT NULL DEFAULT '',
  severity TEXT NOT NULL CHECK (severity IN ('critical', 'high', 'medium', 'low', 'info')),
  priority_rank INTEGER NOT NULL DEFAULT 100,
  priority_score INTEGER NOT NULL DEFAULT 0,
  confidence TEXT NOT NULL CHECK (confidence IN ('high', 'medium', 'low')),
  urgency TEXT NOT NULL DEFAULT 'normal' CHECK (urgency IN ('immediate', 'soon', 'normal', 'low')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN (
    'open',
    'action_planned',
    'action_reported_complete',
    'awaiting_report',
    'confirmed',
    'unresolved',
    'needs_manual_review'
  )),
  source_snapshot_id INTEGER,
  linked_account_ref TEXT DEFAULT '',
  linked_lender_name TEXT DEFAULT '',
  recommended_action TEXT NOT NULL,
  limitations TEXT NOT NULL DEFAULT '',
  data_source TEXT NOT NULL DEFAULT 'manual' CHECK (data_source IN ('manual', 'demo')),
  suggested_recheck_date TEXT,
  recheck_basis TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (source_snapshot_id) REFERENCES report_snapshots(id) ON DELETE SET NULL,
  UNIQUE(user_id, dedupe_key)
);

CREATE INDEX IF NOT EXISTS idx_cases_user_priority
  ON cases(user_id, priority_rank ASC, priority_score DESC, id ASC);

CREATE TABLE IF NOT EXISTS case_evidence (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  case_id INTEGER NOT NULL,
  snapshot_id INTEGER,
  field_name TEXT NOT NULL,
  previous_value TEXT,
  current_value TEXT,
  explanation TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE,
  FOREIGN KEY (snapshot_id) REFERENCES report_snapshots(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_evidence_case
  ON case_evidence(case_id);

CREATE TABLE IF NOT EXISTS case_actions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  case_id INTEGER NOT NULL,
  action_type TEXT NOT NULL CHECK (action_type IN (
    'planned', 'started', 'payment_recorded', 'contacted_lender',
    'dispute_filed', 'verified_documents', 'completed_reported', 'note'
  )),
  description TEXT NOT NULL,
  action_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'recorded' CHECK (status IN ('planned', 'in_progress', 'reported_complete', 'recorded')),
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_actions_case
  ON case_actions(case_id, action_date DESC, id DESC);

CREATE TABLE IF NOT EXISTS disputes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  case_id INTEGER,
  bureau TEXT NOT NULL CHECK (bureau IN ('CIBIL', 'Experian', 'Equifax', 'CRIF High Mark', 'Lender')),
  lender_name TEXT NOT NULL DEFAULT '',
  dispute_type TEXT NOT NULL CHECK (dispute_type IN (
    'account_not_recognized',
    'incorrect_balance',
    'incorrect_account_status',
    'duplicate_account',
    'incorrect_ownership',
    'closed_account_active',
    'incorrect_payment_history',
    'unrecognized_enquiry',
    'other'
  )),
  filed_date TEXT,
  reference_number TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN (
    'draft', 'filed', 'under_review', 'response_received', 'resolved', 'rejected', 'escalated'
  )),
  response_date TEXT,
  resolution_notes TEXT DEFAULT '',
  data_source TEXT NOT NULL DEFAULT 'manual' CHECK (data_source IN ('manual', 'demo')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_disputes_user
  ON disputes(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS case_verifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  case_id INTEGER NOT NULL,
  previous_snapshot_id INTEGER,
  newer_snapshot_id INTEGER NOT NULL,
  verification_status TEXT NOT NULL CHECK (verification_status IN (
    'confirmed', 'unresolved', 'awaiting_report', 'needs_manual_review'
  )),
  evidence_summary TEXT NOT NULL,
  details_json TEXT DEFAULT '{}',
  verified_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE,
  FOREIGN KEY (previous_snapshot_id) REFERENCES report_snapshots(id) ON DELETE SET NULL,
  FOREIGN KEY (newer_snapshot_id) REFERENCES report_snapshots(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_verifications_case
  ON case_verifications(case_id, verified_at DESC);
`;

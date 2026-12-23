import { getDb } from '../db/database.js';
import { paiseToRupees, rupeesToPaise } from '../utils/money.js';

export function formatAccountRow(row) {
  if (!row) return null;
  return {
    ...row,
    credit_limit: paiseToRupees(row.credit_limit_paise),
    outstanding_balance: paiseToRupees(row.outstanding_balance_paise),
    total_due: paiseToRupees(row.total_due_paise),
    minimum_due: paiseToRupees(row.minimum_due_paise),
    overdue_amount: paiseToRupees(row.overdue_amount_paise),
    user_marked_closed: Boolean(row.user_marked_closed),
    user_marked_not_mine: Boolean(row.user_marked_not_mine),
  };
}

export function listSnapshotsByUser(userId) {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT rs.*,
              (SELECT COUNT(*) FROM credit_accounts ca WHERE ca.snapshot_id = rs.id) AS account_count,
              (SELECT COUNT(*) FROM enquiries e WHERE e.snapshot_id = rs.id) AS enquiry_count
       FROM report_snapshots rs
       WHERE rs.user_id = ?
       ORDER BY rs.report_date DESC, rs.id DESC`
    )
    .all(userId);
  return rows;
}

export function getLatestSnapshotByUser(userId) {
  const db = getDb();
  return db
    .prepare(
      `SELECT * FROM report_snapshots
       WHERE user_id = ?
       ORDER BY report_date DESC, id DESC
       LIMIT 1`
    )
    .get(userId);
}

export function getSnapshotByIdForUser(snapshotId, userId) {
  const db = getDb();
  const snapshot = db
    .prepare('SELECT * FROM report_snapshots WHERE id = ? AND user_id = ?')
    .get(snapshotId, userId);
  if (!snapshot) return null;

  const accounts = db
    .prepare('SELECT * FROM credit_accounts WHERE snapshot_id = ? ORDER BY id ASC')
    .all(snapshot.id)
    .map(formatAccountRow);

  const enquiries = db
    .prepare('SELECT * FROM enquiries WHERE snapshot_id = ? ORDER BY enquiry_date DESC, id DESC')
    .all(snapshot.id);

  return {
    ...snapshot,
    accounts,
    enquiries,
  };
}

export function getSnapshotRawRecords(snapshotId) {
  const db = getDb();
  const accounts = db
    .prepare('SELECT * FROM credit_accounts WHERE snapshot_id = ? ORDER BY id ASC')
    .all(snapshotId);
  const enquiries = db
    .prepare('SELECT * FROM enquiries WHERE snapshot_id = ? ORDER BY enquiry_date DESC, id DESC')
    .all(snapshotId);
  return { accounts, enquiries };
}

export function createSnapshotWithChildren(userId, payload) {
  const db = getDb();
  const tx = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO report_snapshots
          (user_id, bureau, report_date, score, score_source, data_source, remarks)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        userId,
        payload.bureau,
        payload.reportDate,
        payload.score ?? null,
        payload.scoreSource || (payload.dataSource === 'demo' ? 'demo_fictional' : 'user_entered'),
        payload.dataSource || 'manual',
        payload.remarks || ''
      );

    const snapshotId = Number(info.lastInsertRowid);

    const insertAccount = db.prepare(
      `INSERT INTO credit_accounts (
        snapshot_id, external_reference, account_type, lender_name,
        ownership_status, account_status,
        credit_limit_paise, outstanding_balance_paise,
        total_due_paise, minimum_due_paise, overdue_amount_paise,
        due_date, opened_date, closed_date, payment_history,
        user_marked_closed, user_marked_not_mine, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const acc of payload.accounts || []) {
      insertAccount.run(
        snapshotId,
        acc.externalReference || '',
        acc.accountType,
        acc.lenderName.trim(),
        acc.ownershipStatus || 'individual',
        acc.accountStatus || 'active',
        toPaiseSafe(acc.creditLimitPaise, acc.creditLimit),
        toPaiseSafe(acc.outstandingBalancePaise, acc.outstandingBalance),
        toPaiseSafe(acc.totalDuePaise, acc.totalDue),
        toPaiseSafe(acc.minimumDuePaise, acc.minimumDue),
        toPaiseSafe(acc.overdueAmountPaise, acc.overdueAmount),
        acc.dueDate || null,
        acc.openedDate || null,
        acc.closedDate || null,
        acc.paymentHistory || '',
        acc.userMarkedClosed ? 1 : 0,
        acc.userMarkedNotMine ? 1 : 0,
        acc.notes || ''
      );
    }

    const insertEnquiry = db.prepare(
      `INSERT INTO enquiries (snapshot_id, lender_name, enquiry_type, enquiry_date, recognition_status)
       VALUES (?, ?, ?, ?, ?)`
    );

    for (const enq of payload.enquiries || []) {
      insertEnquiry.run(
        snapshotId,
        (enq.lenderName || '').trim(),
        enq.enquiryType || 'unknown',
        enq.enquiryDate,
        enq.recognitionStatus || 'recognized'
      );
    }

    return getSnapshotByIdForUser(snapshotId, userId);
  });

  return tx();
}

export function deleteSnapshotForUser(snapshotId, userId) {
  const db = getDb();
  return db
    .prepare('DELETE FROM report_snapshots WHERE id = ? AND user_id = ?')
    .run(snapshotId, userId);
}

export function deleteDemoDataForUser(userId) {
  const db = getDb();
  const tx = db.transaction(() => {
    db.prepare(`DELETE FROM report_snapshots WHERE user_id = ? AND data_source = 'demo'`).run(userId);
    db.prepare(`DELETE FROM cases WHERE user_id = ? AND data_source = 'demo'`).run(userId);
    db.prepare(`DELETE FROM disputes WHERE user_id = ? AND data_source = 'demo'`).run(userId);
  });
  tx();
}

function toPaiseSafe(paiseVal, rupeeVal) {
  if (Number.isSafeInteger(paiseVal)) return paiseVal;
  if (rupeeVal === null || rupeeVal === undefined || rupeeVal === '') return null;
  return rupeesToPaise(rupeeVal);
}

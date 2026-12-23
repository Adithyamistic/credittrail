import { getDb } from '../db/database.js';
import { paiseToRupees, rupeesToPaise } from '../utils/money.js';

export function listPaymentsByUser(userId) {
  const rows = getDb()
    .prepare(
      `SELECT * FROM payment_records
       WHERE user_id = ?
       ORDER BY payment_date DESC, id DESC`
    )
    .all(userId);
  return rows.map((r) => ({
    ...r,
    amount: paiseToRupees(r.amount_paise),
    total_due: paiseToRupees(r.total_due_paise),
    minimum_due: paiseToRupees(r.minimum_due_paise),
  }));
}

export function createPaymentRecord(userId, payload) {
  const db = getDb();
  const amountPaise = Number.isSafeInteger(payload.amountPaise)
    ? payload.amountPaise
    : rupeesToPaise(payload.amount);
  const totalDuePaise =
    payload.totalDue !== undefined && payload.totalDue !== null && payload.totalDue !== ''
      ? rupeesToPaise(payload.totalDue)
      : null;
  const minDuePaise =
    payload.minimumDue !== undefined && payload.minimumDue !== null && payload.minimumDue !== ''
      ? rupeesToPaise(payload.minimumDue)
      : null;

  const info = db
    .prepare(
      `INSERT INTO payment_records (
        user_id, account_id, lender_name, account_type,
        amount_paise, total_due_paise, minimum_due_paise,
        due_date, payment_date, payment_status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      userId,
      payload.accountId ?? null,
      (payload.lenderName || '').trim(),
      payload.accountType || 'credit_card',
      amountPaise,
      totalDuePaise,
      minDuePaise,
      payload.dueDate || null,
      payload.paymentDate,
      payload.paymentStatus,
      payload.notes || ''
    );

  const row = db.prepare('SELECT * FROM payment_records WHERE id = ?').get(info.lastInsertRowid);
  return {
    ...row,
    amount: paiseToRupees(row.amount_paise),
    total_due: paiseToRupees(row.total_due_paise),
    minimum_due: paiseToRupees(row.minimum_due_paise),
  };
}

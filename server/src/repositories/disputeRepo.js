import { getDb } from '../db/database.js';
import { enrichDispute } from '../services/disputes/disputeService.js';

export function listDisputesByUser(userId) {
  const rows = getDb()
    .prepare(
      `SELECT d.*, c.title AS case_title, c.status AS case_status
       FROM disputes d
       LEFT JOIN cases c ON c.id = d.case_id
       WHERE d.user_id = ?
       ORDER BY d.created_at DESC, d.id DESC`
    )
    .all(userId);
  return rows.map((r) => enrichDispute(r));
}

export function getDisputeByIdForUser(disputeId, userId) {
  const row = getDb()
    .prepare(
      `SELECT d.*, c.title AS case_title, c.status AS case_status
       FROM disputes d
       LEFT JOIN cases c ON c.id = d.case_id
       WHERE d.id = ? AND d.user_id = ?`
    )
    .get(disputeId, userId);
  return enrichDispute(row);
}

export function createDisputeForUser(userId, payload) {
  const db = getDb();
  const tx = db.transaction(() => {
    if (payload.caseId) {
      const ownCase = db
        .prepare('SELECT id FROM cases WHERE id = ? AND user_id = ?')
        .get(payload.caseId, userId);
      if (!ownCase) {
        return { error: 'CASE_NOT_FOUND' };
      }
    }

    const info = db
      .prepare(
        `INSERT INTO disputes (
          user_id, case_id, bureau, lender_name, dispute_type,
          filed_date, reference_number, status, response_date, resolution_notes, data_source
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        userId,
        payload.caseId ?? null,
        payload.bureau,
        (payload.lenderName || '').trim(),
        payload.disputeType,
        payload.filedDate || null,
        (payload.referenceNumber || '').trim(),
        payload.status || (payload.filedDate ? 'filed' : 'draft'),
        payload.responseDate || null,
        payload.resolutionNotes || '',
        payload.dataSource || 'manual'
      );

    const disputeId = Number(info.lastInsertRowid);

    if (payload.caseId && payload.filedDate) {
      db.prepare(
        `INSERT INTO case_actions (case_id, action_type, description, action_date, status, notes)
         VALUES (?, 'dispute_filed', ?, ?, 'reported_complete', ?)`
      ).run(
        payload.caseId,
        `Dispute logged with ${payload.bureau}${payload.referenceNumber ? ` (Ref: ${payload.referenceNumber})` : ''}`,
        payload.filedDate,
        payload.resolutionNotes || ''
      );
      db.prepare(
        `UPDATE cases
         SET status = CASE WHEN status = 'confirmed' THEN 'confirmed' ELSE 'awaiting_report' END,
             updated_at = datetime('now')
         WHERE id = ? AND user_id = ?`
      ).run(payload.caseId, userId);
    }

    return getDisputeByIdForUser(disputeId, userId);
  });

  return tx();
}

export function updateDisputeForUser(disputeId, userId, payload) {
  const db = getDb();
  const existing = db
    .prepare('SELECT id FROM disputes WHERE id = ? AND user_id = ?')
    .get(disputeId, userId);
  if (!existing) return null;

  db.prepare(
    `UPDATE disputes
     SET bureau = COALESCE(?, bureau),
         lender_name = COALESCE(?, lender_name),
         dispute_type = COALESCE(?, dispute_type),
         filed_date = CASE WHEN ? THEN ? ELSE filed_date END,
         reference_number = COALESCE(?, reference_number),
         status = COALESCE(?, status),
         response_date = CASE WHEN ? THEN ? ELSE response_date END,
         resolution_notes = COALESCE(?, resolution_notes),
         updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`
  ).run(
    payload.bureau ?? null,
    payload.lenderName !== undefined ? payload.lenderName.trim() : null,
    payload.disputeType ?? null,
    Object.prototype.hasOwnProperty.call(payload, 'filedDate') ? 1 : 0,
    payload.filedDate || null,
    payload.referenceNumber !== undefined ? payload.referenceNumber.trim() : null,
    payload.status ?? null,
    Object.prototype.hasOwnProperty.call(payload, 'responseDate') ? 1 : 0,
    payload.responseDate || null,
    payload.resolutionNotes !== undefined ? payload.resolutionNotes : null,
    disputeId,
    userId
  );

  return getDisputeByIdForUser(disputeId, userId);
}

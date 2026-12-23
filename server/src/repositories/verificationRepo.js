import { getDb } from '../db/database.js';

export function listVerificationsByUser(userId) {
  return getDb()
    .prepare(
      `SELECT cv.*,
              c.title AS case_title,
              c.rule_code,
              c.linked_lender_name,
              c.data_source,
              ps.bureau AS previous_bureau,
              ps.report_date AS previous_report_date,
              ns.bureau AS newer_bureau,
              ns.report_date AS newer_report_date
       FROM case_verifications cv
       JOIN cases c ON c.id = cv.case_id
       LEFT JOIN report_snapshots ps ON ps.id = cv.previous_snapshot_id
       JOIN report_snapshots ns ON ns.id = cv.newer_snapshot_id
       WHERE c.user_id = ?
       ORDER BY cv.verified_at DESC, cv.id DESC`
    )
    .all(userId);
}

export function recordComparisonVerifications({
  userId,
  previousSnapshotId,
  newerSnapshotId,
  caseEvaluations = [],
  applyToCases = true,
}) {
  const db = getDb();
  const tx = db.transaction(() => {
    const insertVerif = db.prepare(
      `INSERT INTO case_verifications
        (case_id, previous_snapshot_id, newer_snapshot_id, verification_status, evidence_summary, details_json)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    const updateCase = db.prepare(
      `UPDATE cases SET status = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?`
    );

    const saved = [];
    for (const ev of caseEvaluations) {
      // Only persist verification entries belonging to this user
      const own = db
        .prepare('SELECT id FROM cases WHERE id = ? AND user_id = ?')
        .get(ev.caseId, userId);
      if (!own) continue;

      const info = insertVerif.run(
        ev.caseId,
        previousSnapshotId,
        newerSnapshotId,
        ev.verificationStatus,
        ev.evidenceSummary,
        JSON.stringify(ev.details || {})
      );

      if (applyToCases) {
        updateCase.run(ev.verificationStatus, ev.caseId, userId);
      }

      saved.push({ id: Number(info.lastInsertRowid), ...ev });
    }
    return saved;
  });

  return tx();
}

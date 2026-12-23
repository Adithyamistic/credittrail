import { getDb } from '../db/database.js';
import { explainPriority } from '../services/recommendations/prioritizationService.js';

export function listCasesByUser(userId, { status, severity } = {}) {
  const db = getDb();
  const clauses = ['c.user_id = ?'];
  const params = [userId];

  if (status) {
    clauses.push('c.status = ?');
    params.push(status);
  }
  if (severity) {
    clauses.push('c.severity = ?');
    params.push(severity);
  }

  const rows = db
    .prepare(
      `SELECT c.*,
              (SELECT COUNT(*) FROM case_actions ca WHERE ca.case_id = c.id) AS action_count,
              (SELECT COUNT(*) FROM case_evidence ce WHERE ce.case_id = c.id) AS evidence_count,
              (SELECT cv.verification_status FROM case_verifications cv WHERE cv.case_id = c.id ORDER BY cv.verified_at DESC, cv.id DESC LIMIT 1) AS latest_verification_status,
              (SELECT cv.verified_at FROM case_verifications cv WHERE cv.case_id = c.id ORDER BY cv.verified_at DESC, cv.id DESC LIMIT 1) AS latest_verified_at
       FROM cases c
       WHERE ${clauses.join(' AND ')}
       ORDER BY c.priority_rank ASC, c.priority_score DESC, c.rule_code ASC, c.dedupe_key ASC`
    )
    .all(...params);

  return rows.map((row) => ({
    ...row,
    priority_explanation: explainPriority(row),
  }));
}

export function getCaseByIdForUser(caseId, userId) {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM cases WHERE id = ? AND user_id = ?')
    .get(caseId, userId);
  if (!row) return null;

  const evidence = db
    .prepare('SELECT * FROM case_evidence WHERE case_id = ? ORDER BY id ASC')
    .all(caseId);
  const actions = db
    .prepare('SELECT * FROM case_actions WHERE case_id = ? ORDER BY action_date DESC, id DESC')
    .all(caseId);
  const verifications = db
    .prepare(
      `SELECT cv.*,
              ps.report_date AS previous_report_date, ps.bureau AS previous_bureau,
              ns.report_date AS newer_report_date, ns.bureau AS newer_bureau
       FROM case_verifications cv
       LEFT JOIN report_snapshots ps ON ps.id = cv.previous_snapshot_id
       JOIN report_snapshots ns ON ns.id = cv.newer_snapshot_id
       WHERE cv.case_id = ?
       ORDER BY cv.verified_at DESC, cv.id DESC`
    )
    .all(caseId);
  const disputes = db
    .prepare('SELECT * FROM disputes WHERE case_id = ? AND user_id = ? ORDER BY created_at DESC')
    .all(caseId, userId);

  return {
    ...row,
    priority_explanation: explainPriority(row),
    evidence,
    actions,
    verifications,
    disputes,
  };
}

export function getCaseHistoryForUser(caseId, userId) {
  const detail = getCaseByIdForUser(caseId, userId);
  if (!detail) return null;

  const events = [
    {
      type: 'case_created',
      timestamp: detail.created_at,
      title: 'Case created from report analysis',
      description: detail.title,
      verified: false,
    },
    ...detail.actions.map((a) => ({
      type: 'user_action',
      actionType: a.action_type,
      timestamp: a.action_date,
      title: `User-reported action: ${a.action_type.replaceAll('_', ' ')}`,
      description: a.description,
      notes: a.notes,
      status: a.status,
      verified: false,
    })),
    ...detail.verifications.map((v) => ({
      type: 'report_verification',
      timestamp: v.verified_at,
      title: `Report comparison: ${v.verification_status.replaceAll('_', ' ')}`,
      description: v.evidence_summary,
      status: v.verification_status,
      bureau: v.newer_bureau,
      reportDate: v.newer_report_date,
      verified: v.verification_status === 'confirmed',
    })),
  ];

  events.sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
  return { caseId: detail.id, status: detail.status, events };
}

/**
 * Persist generated recommendations idempotently using (user_id, dedupe_key).
 * Existing user-reported statuses / confirmed statuses are preserved unless
 * verification updates them.
 */
export function upsertCasesFromRecommendations(userId, recommendations) {
  const db = getDb();
  const selectExisting = db.prepare(
    'SELECT id, status FROM cases WHERE user_id = ? AND dedupe_key = ?'
  );
  const insertCase = db.prepare(
    `INSERT INTO cases (
      user_id, rule_code, dedupe_key, category, title, description,
      why_it_matters, severity, priority_rank, priority_score, confidence,
      urgency, status, source_snapshot_id, linked_account_ref, linked_lender_name,
      recommended_action, limitations, data_source, suggested_recheck_date, recheck_basis
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const updateCaseMeta = db.prepare(
    `UPDATE cases
     SET title = ?, description = ?, why_it_matters = ?, severity = ?,
         priority_rank = ?, priority_score = ?, confidence = ?, urgency = ?,
         source_snapshot_id = ?, recommended_action = ?, limitations = ?,
         suggested_recheck_date = ?, recheck_basis = ?, updated_at = datetime('now')
     WHERE id = ?`
  );
  const insertEvidence = db.prepare(
    `INSERT INTO case_evidence (case_id, snapshot_id, field_name, previous_value, current_value, explanation)
     VALUES (?, ?, ?, ?, ?, ?)`
  );

  const tx = db.transaction(() => {
    const affectedIds = [];
    for (const rec of recommendations) {
      const existing = selectExisting.get(userId, rec.dedupe_key);
      let caseId;
      if (existing) {
        caseId = existing.id;
        updateCaseMeta.run(
          rec.title,
          rec.description,
          rec.why_it_matters,
          rec.severity,
          rec.priority_rank,
          rec.priority_score,
          rec.confidence,
          rec.urgency,
          rec.source_snapshot_id,
          rec.recommended_action,
          rec.limitations,
          rec.suggested_recheck_date,
          rec.recheck_basis,
          caseId
        );
      } else {
        const info = insertCase.run(
          userId,
          rec.rule_code,
          rec.dedupe_key,
          rec.category,
          rec.title,
          rec.description,
          rec.why_it_matters,
          rec.severity,
          rec.priority_rank,
          rec.priority_score,
          rec.confidence,
          rec.urgency,
          rec.source_snapshot_id,
          rec.linked_account_ref || '',
          rec.linked_lender_name || '',
          rec.recommended_action,
          rec.limitations,
          rec.data_source || 'manual',
          rec.suggested_recheck_date,
          rec.recheck_basis
        );
        caseId = Number(info.lastInsertRowid);
        for (const ev of rec.evidence || []) {
          insertEvidence.run(
            caseId,
            rec.source_snapshot_id,
            ev.field_name,
            ev.previous_value ?? null,
            ev.current_value ?? null,
            ev.explanation
          );
        }
      }
      affectedIds.push(caseId);
    }
    return affectedIds;
  });

  return tx();
}

export function updateCaseStatusForUser(caseId, userId, { status, suggestedRecheckDate, recheckBasis }) {
  const db = getDb();
  const tx = db.transaction(() => {
    const existing = db.prepare('SELECT id FROM cases WHERE id = ? AND user_id = ?').get(caseId, userId);
    if (!existing) return null;

    db.prepare(
      `UPDATE cases
       SET status = COALESCE(?, status),
           suggested_recheck_date = COALESCE(?, suggested_recheck_date),
           recheck_basis = COALESCE(?, recheck_basis),
           updated_at = datetime('now')
       WHERE id = ? AND user_id = ?`
    ).run(
      status ?? null,
      suggestedRecheckDate ?? null,
      recheckBasis ?? null,
      caseId,
      userId
    );
    return getCaseByIdForUser(caseId, userId);
  });
  return tx();
}

export function addCaseActionForUser(caseId, userId, action, nextStatus = null, recheckMeta = null) {
  const db = getDb();
  const tx = db.transaction(() => {
    const existing = db.prepare('SELECT id, status FROM cases WHERE id = ? AND user_id = ?').get(caseId, userId);
    if (!existing) return null;

    db.prepare(
      `INSERT INTO case_actions (case_id, action_type, description, action_date, status, notes)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      caseId,
      action.actionType,
      action.description.trim(),
      action.actionDate,
      action.status || 'recorded',
      action.notes || ''
    );

    if (nextStatus && existing.status !== 'confirmed') {
      db.prepare(
        `UPDATE cases
         SET status = ?,
             suggested_recheck_date = COALESCE(?, suggested_recheck_date),
             recheck_basis = COALESCE(?, recheck_basis),
             updated_at = datetime('now')
         WHERE id = ? AND user_id = ?`
      ).run(
        nextStatus,
        recheckMeta?.suggestedRecheckDate ?? null,
        recheckMeta?.basis ?? null,
        caseId,
        userId
      );
    }

    return getCaseByIdForUser(caseId, userId);
  });
  return tx();
}

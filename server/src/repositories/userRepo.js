import { getDb } from '../db/database.js';

export function findUserByEmail(email) {
  return getDb()
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(email.trim().toLowerCase());
}

export function findUserById(id) {
  return getDb()
    .prepare(
      'SELECT id, name, email, goal, city_region, is_demo_user, utilization_threshold, created_at, updated_at FROM users WHERE id = ?'
    )
    .get(id);
}

export function createUser({ name, email, passwordHash, goal = '', cityRegion = '', consentVersion = '1.0.0' }) {
  const db = getDb();
  const tx = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, goal, city_region)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(name.trim(), email.trim().toLowerCase(), passwordHash, goal.trim(), cityRegion.trim());
    const userId = Number(info.lastInsertRowid);
    db.prepare(
      `INSERT INTO consents (user_id, consent_version) VALUES (?, ?)`
    ).run(userId, consentVersion);
    return findUserById(userId);
  });
  return tx();
}

export function updateUserProfile(userId, { name, goal, cityRegion, utilizationThreshold }) {
  const db = getDb();
  db.prepare(
    `UPDATE users
     SET name = COALESCE(?, name),
         goal = COALESCE(?, goal),
         city_region = COALESCE(?, city_region),
         utilization_threshold = COALESCE(?, utilization_threshold),
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    name !== undefined ? name.trim() : null,
    goal !== undefined ? goal.trim() : null,
    cityRegion !== undefined ? cityRegion.trim() : null,
    utilizationThreshold !== undefined ? utilizationThreshold : null,
    userId
  );
  return findUserById(userId);
}

export function getUserConsents(userId) {
  return getDb()
    .prepare('SELECT id, consent_version, accepted_at FROM consents WHERE user_id = ? ORDER BY accepted_at DESC')
    .all(userId);
}

export function deleteUserAccount(userId) {
  const db = getDb();
  return db.prepare('DELETE FROM users WHERE id = ?').run(userId);
}

export function setDemoUserFlag(userId, isDemo) {
  getDb()
    .prepare(`UPDATE users SET is_demo_user = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(isDemo ? 1 : 0, userId);
}

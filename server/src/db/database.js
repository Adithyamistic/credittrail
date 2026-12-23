import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { env } from '../config/env.js';
import { SCHEMA_SQL } from './schema.js';

let dbInstance = null;

export function createDatabase(dbPath = env.dbPath) {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.exec(SCHEMA_SQL);
  return db;
}

export function getDb() {
  if (!dbInstance) {
    dbInstance = createDatabase(env.dbPath);
  }
  return dbInstance;
}

export function setDb(instance) {
  dbInstance = instance;
}

export function closeDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

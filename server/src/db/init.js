import { getDb, closeDb } from './database.js';
import { env } from '../config/env.js';

getDb();
console.log(`CreditTrail SQLite database initialized at: ${env.dbPath}`);
closeDb();

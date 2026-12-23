import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_ROOT = path.resolve(__dirname, '../..');
const PROJECT_ROOT = path.resolve(SERVER_ROOT, '..');

// Load .env from project root first, then server/ if present
dotenv.config({ path: path.join(PROJECT_ROOT, '.env') });
dotenv.config({ path: path.join(SERVER_ROOT, '.env'), override: false });

const isProd = process.env.NODE_ENV === 'production';
const isTest = process.env.NODE_ENV === 'test' || process.env.VITEST === 'true';

const defaultJwtSecret = isProd
  ? undefined
  : 'credittrail-dev-local-secret-change-in-production-min32';

const jwtSecret = process.env.JWT_SECRET || defaultJwtSecret;

if (!jwtSecret || jwtSecret.length < 16) {
  throw new Error('JWT_SECRET must be set and at least 16 characters long.');
}

const rawDbPath = process.env.DB_PATH || './data/credittrail.sqlite';
const resolvedDbPath =
  rawDbPath === ':memory:'
    ? ':memory:'
    : path.isAbsolute(rawDbPath)
      ? rawDbPath
      : path.resolve(SERVER_ROOT, rawDbPath);

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  isTest,
  port: Number(process.env.PORT || 4000),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  dbPath: resolvedDbPath,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  defaultUtilizationThreshold: Number(process.env.DEFAULT_UTILIZATION_THRESHOLD || 30),
  cookieName: process.env.COOKIE_NAME || 'credittrail_session',
  cookieSecure: process.env.COOKIE_SECURE === 'true' || isProd,
  serverRoot: SERVER_ROOT,
  projectRoot: PROJECT_ROOT,
  consentVersion: '1.0.0',
};

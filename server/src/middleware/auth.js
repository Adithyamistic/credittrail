import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { unauthorized } from '../utils/errors.js';
import { getDb } from '../db/database.js';

export function signSessionToken(userId) {
  return jwt.sign({ sub: String(userId) }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

export function setSessionCookie(res, token) {
  res.cookie(env.cookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(env.cookieName, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    path: '/',
  });
}

export function requireAuth(req, res, next) {
  const cookieToken = req.cookies?.[env.cookieName];
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const token = cookieToken || bearerToken;

  if (!token) {
    return next(unauthorized('Please sign in to continue.'));
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    return next(unauthorized('Your session has expired or is invalid. Please sign in again.'));
  }

  const userId = Number(payload.sub);
  if (!Number.isInteger(userId) || userId <= 0) {
    return next(unauthorized('Invalid session token.'));
  }

  const db = getDb();
  const user = db
    .prepare(
      'SELECT id, name, email, goal, city_region, is_demo_user, utilization_threshold, created_at, updated_at FROM users WHERE id = ?'
    )
    .get(userId);

  if (!user) {
    return next(unauthorized('Account no longer exists.'));
  }

  req.user = user;
  return next();
}

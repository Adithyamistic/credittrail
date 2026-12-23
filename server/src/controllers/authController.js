import bcrypt from 'bcrypt';
import { env } from '../config/env.js';
import { conflict, unauthorized } from '../utils/errors.js';
import { createUser, findUserByEmail, getUserConsents } from '../repositories/userRepo.js';
import { clearSessionCookie, setSessionCookie, signSessionToken } from '../middleware/auth.js';

export async function register(req, res) {
  const { name, email, password, goal, cityRegion } = req.validatedBody;
  const existing = findUserByEmail(email);
  if (existing) {
    throw conflict('An account with this email already exists.', 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = createUser({
    name,
    email,
    passwordHash,
    goal,
    cityRegion,
    consentVersion: env.consentVersion,
  });

  const token = signSessionToken(user.id);
  setSessionCookie(res, token);

  res.status(201).json({
    success: true,
    data: {
      user,
      consents: getUserConsents(user.id),
    },
  });
}

export async function login(req, res) {
  const { email, password } = req.validatedBody;
  const userRow = findUserByEmail(email);
  if (!userRow) {
    throw unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const matches = await bcrypt.compare(password, userRow.password_hash);
  if (!matches) {
    throw unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const token = signSessionToken(userRow.id);
  setSessionCookie(res, token);

  // Strip password_hash before returning
  const { password_hash: _ignored, ...safeUser } = userRow;

  res.status(200).json({
    success: true,
    data: {
      user: safeUser,
      consents: getUserConsents(safeUser.id),
    },
  });
}

export function logout(_req, res) {
  clearSessionCookie(res);
  res.status(200).json({
    success: true,
    data: { message: 'Signed out successfully.' },
  });
}

export function me(req, res) {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
      consents: getUserConsents(req.user.id),
    },
  });
}

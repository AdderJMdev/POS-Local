import { Router } from 'express';
import { pool } from '../../db/pool.js';
import { asyncHandler, badRequest, tooManyRequests, unauthorized } from '../../utils/http.js';
import { verifyPassword } from '../../auth/password.js';
import {
  newSessionToken, sessionCookie, clearSessionCookie,
  sessionTokenFromHeader, SESSION_TTL_DAYS,
} from '../../auth/session.js';
import { ALL_PERMISSIONS, parsePermissions } from '../../auth/permissions.js';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';

const router = Router();

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const attempts = new Map();

function attemptKey(req, username) {
  return `${req.ip || 'unknown'}:${username.toLowerCase()}`;
}

function isRateLimited(key) {
  const entry = attempts.get(key);
  if (!entry) return false;
  if (Date.now() - entry.first > WINDOW_MS) {
    attempts.delete(key);
    return false;
  }
  return entry.count >= MAX_ATTEMPTS;
}

function registerFailure(key) {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || now - entry.first > WINDOW_MS) {
    attempts.set(key, { first: now, count: 1 });
  } else {
    entry.count += 1;
  }
  if (attempts.size > 5000) {
    for (const [keyName, value] of attempts) {
      if (now - value.first > WINDOW_MS) attempts.delete(keyName);
    }
  }
}

function userPayload(row) {
  return {
    id: row.id,
    username: row.username,
    role: { id: row.role_id, name: row.role_name, is_admin: !!row.is_admin },
    permissions: row.is_admin ? ALL_PERMISSIONS : parsePermissions(row.permissions),
  };
}

router.post('/login', asyncHandler(async (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');
  if (!username || !password) throw badRequest('Ingresa usuario y contraseña.');

  const key = attemptKey(req, username);
  if (isRateLimited(key)) throw tooManyRequests();

  const [[row]] = await pool.query(
    `SELECT u.id, u.username, u.password_hash, u.active,
            r.id AS role_id, r.name AS role_name, r.permissions, r.is_admin
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE u.username = $1`,
    [username]
  );
  if (!row || !verifyPassword(password, row.password_hash)) {
    registerFailure(key);
    throw unauthorized('Usuario o contraseña incorrectos.');
  }
  if (!row.active) {
    registerFailure(key);
    throw unauthorized('Usuario inactivo. Contacta al administrador.');
  }

  attempts.delete(key);
  await pool.query('DELETE FROM sessions WHERE expires_at <= NOW()');
  const token = newSessionToken();
  await pool.query(
    'INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, NOW() + make_interval(days => $3))',
    [token, row.id, SESSION_TTL_DAYS]
  );

  res.setHeader('Set-Cookie', sessionCookie(token));
  res.json({ user: userPayload(row) });
}));

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const { sessionToken, ...user } = req.user;
  res.json({ user });
}));

router.post('/logout', optionalAuth, asyncHandler(async (req, res) => {
  const token = req.user?.sessionToken || sessionTokenFromHeader(req.headers.cookie || '');
  if (token) await pool.query('DELETE FROM sessions WHERE token = $1', [token]);
  res.setHeader('Set-Cookie', clearSessionCookie());
  res.json({ ok: true });
}));

export default router;

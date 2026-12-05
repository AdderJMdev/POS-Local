import { Router } from 'express';
import { pool } from '../../db/pool.js';
import { asyncHandler, badRequest, unauthorized } from '../../utils/http.js';
import { verifyPassword } from '../../auth/password.js';
import {
  newSessionToken, sessionCookie, clearSessionCookie,
  parseCookies, SESSION_COOKIE, SESSION_TTL_DAYS,
} from '../../auth/session.js';
import { ALL_PERMISSIONS, parsePermissions } from '../../auth/permissions.js';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';

const router = Router();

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

  const [[row]] = await pool.query(
    `SELECT u.id, u.username, u.password_hash, u.active,
            r.id AS role_id, r.name AS role_name, r.permissions, r.is_admin
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE u.username=?`,
    [username]
  );
  if (!row || !verifyPassword(password, row.password_hash)) {
    throw unauthorized('Usuario o contraseña incorrectos.');
  }
  if (!row.active) throw unauthorized('Usuario inactivo. Contacta al administrador.');

  await pool.query('DELETE FROM sessions WHERE expires_at <= NOW(3)');
  const token = newSessionToken();
  await pool.query(
    'INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, DATE_ADD(NOW(3), INTERVAL ? DAY))',
    [token, row.id, SESSION_TTL_DAYS]
  );

  res.setHeader('Set-Cookie', sessionCookie(token));
  res.json({ user: userPayload(row) });
}));

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  res.json({ user: req.user });
}));

router.post('/logout', optionalAuth, asyncHandler(async (req, res) => {
  const token = req.user?.sessionToken || parseCookies(req.headers.cookie || '')[SESSION_COOKIE];
  if (token) await pool.query('DELETE FROM sessions WHERE token=?', [token]);
  res.setHeader('Set-Cookie', clearSessionCookie());
  res.json({ ok: true });
}));

export default router;

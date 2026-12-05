import { pool } from '../db/pool.js';
import { parseCookies, SESSION_COOKIE } from '../auth/session.js';
import { ALL_PERMISSIONS, parsePermissions } from '../auth/permissions.js';

export function can(user, permission) {
  return !!user && (!!user.role?.is_admin || user.permissions.includes(permission));
}

export function canAny(user, permissions) {
  return !!user && (!!user.role?.is_admin || permissions.some((permission) => user.permissions.includes(permission)));
}

export async function resolveUser(req) {
  const token = parseCookies(req.headers.cookie || '')[SESSION_COOKIE];
  if (!token) return null;
  const [[row]] = await pool.query(
    `SELECT s.token, u.id, u.username, u.active,
            r.id AS role_id, r.name AS role_name, r.permissions, r.is_admin
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     JOIN roles r ON r.id = u.role_id
     WHERE s.token=? AND s.expires_at > NOW(3)`,
    [token]
  );
  if (!row) return null;
  if (!row.active) {
    await pool.query('DELETE FROM sessions WHERE token=?', [token]);
    return null;
  }
  return {
    id: row.id,
    username: row.username,
    sessionToken: token,
    role: { id: row.role_id, name: row.role_name, is_admin: !!row.is_admin },
    permissions: row.is_admin ? ALL_PERMISSIONS : parsePermissions(row.permissions),
  };
}

export async function optionalAuth(req, _res, next) {
  try {
    req.user = await resolveUser(req);
    next();
  } catch (err) {
    next(err);
  }
}

export async function requireAuth(req, res, next) {
  try {
    const user = req.user || await resolveUser(req);
    if (!user) return res.status(401).json({ error: 'Debes iniciar sesión.' });
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requirePermission(...permissions) {
  return async (req, res, next) => {
    try {
      const user = req.user || await resolveUser(req);
      if (!user) return res.status(401).json({ error: 'Debes iniciar sesión.' });
      req.user = user;
      if (!canAny(user, permissions)) {
        return res.status(403).json({ error: 'No tienes permiso para esta acción.' });
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

export async function requireAdmin(req, res, next) {
  try {
    const user = req.user || await resolveUser(req);
    if (!user) return res.status(401).json({ error: 'Debes iniciar sesión.' });
    req.user = user;
    if (!user.role.is_admin) {
      return res.status(403).json({ error: 'Solo el administrador puede realizar esta acción.' });
    }
    next();
  } catch (err) {
    next(err);
  }
}

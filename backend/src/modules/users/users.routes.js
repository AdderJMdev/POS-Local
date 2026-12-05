import { Router } from 'express';
import { pool } from '../../db/pool.js';
import { asyncHandler, badRequest, notFound } from '../../utils/http.js';
import { hashPassword } from '../../auth/password.js';
import { requireAdmin } from '../../middleware/auth.js';

const router = Router();
router.use(requireAdmin);

function userPayload(row) {
  return {
    id: row.id,
    username: row.username,
    role_id: row.role_id,
    role_name: row.role_name,
    is_admin: !!row.is_admin,
    active: !!row.active,
    created_at: row.created_at,
  };
}

async function findUser(id) {
  const [[row]] = await pool.query(
    `SELECT u.*, r.name AS role_name, r.is_admin
     FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.id = $1`,
    [id]
  );
  return row;
}

async function ensureActiveAdminRemains(targetId, targetIsAdmin, nextRoleIsAdmin, nextActive) {
  if (!targetIsAdmin || (nextRoleIsAdmin && nextActive)) return;
  const [[row]] = await pool.query(
    `SELECT COUNT(*) AS c
     FROM users u JOIN roles r ON r.id = u.role_id
     WHERE r.is_admin = TRUE AND u.active = TRUE AND u.id <> $1`,
    [targetId]
  );
  if (Number(row.c) === 0) {
    throw badRequest('Debe existir al menos un administrador activo.');
  }
}

router.get('/', asyncHandler(async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT u.id, u.username, u.role_id, u.active, u.created_at,
            r.name AS role_name, r.is_admin
     FROM users u JOIN roles r ON r.id = u.role_id
     ORDER BY r.is_admin DESC, u.username ASC`
  );
  res.json({ users: rows.map(userPayload) });
}));

router.post('/', asyncHandler(async (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');
  const roleId = Number(req.body?.role_id);
  const active = req.body?.active !== false;

  if (username.length < 3) throw badRequest('El usuario debe tener al menos 3 caracteres.');
  if (password.length < 6) throw badRequest('La contraseña debe tener al menos 6 caracteres.');
  if (!Number.isInteger(roleId) || roleId <= 0) throw badRequest('Selecciona un rol válido.');

  const [[role]] = await pool.query('SELECT id FROM roles WHERE id = $1', [roleId]);
  if (!role) throw badRequest('El rol seleccionado no existe.');

  const [[duplicate]] = await pool.query('SELECT id FROM users WHERE username = $1', [username]);
  if (duplicate) throw badRequest('Ya existe un usuario con ese nombre.');

  const [result] = await pool.query(
    'INSERT INTO users (username, password_hash, role_id, active) VALUES ($1, $2, $3, $4) RETURNING id',
    [username, hashPassword(password), roleId, active]
  );
  res.status(201).json({ user: userPayload(await findUser(result.insertId)) });
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await findUser(id);
  if (!existing) throw notFound('Usuario no encontrado.');

  const username = String(req.body?.username ?? existing.username).trim();
  const roleId = req.body?.role_id === undefined ? existing.role_id : Number(req.body.role_id);
  const active = req.body?.active === undefined ? !!existing.active : !!req.body.active;
  const password = req.body?.password === undefined ? '' : String(req.body.password);

  if (username.length < 3) throw badRequest('El usuario debe tener al menos 3 caracteres.');
  if (!Number.isInteger(roleId) || roleId <= 0) throw badRequest('Selecciona un rol válido.');
  if (password && password.length < 6) throw badRequest('La contraseña debe tener al menos 6 caracteres.');

  const [[role]] = await pool.query('SELECT id, is_admin FROM roles WHERE id = $1', [roleId]);
  if (!role) throw badRequest('El rol seleccionado no existe.');

  const [[duplicate]] = await pool.query('SELECT id FROM users WHERE username = $1 AND id <> $2', [username, id]);
  if (duplicate) throw badRequest('Ya existe un usuario con ese nombre.');

  await ensureActiveAdminRemains(id, !!existing.is_admin, !!role.is_admin, active);

  if (password) {
    await pool.query(
      'UPDATE users SET username = $1, role_id = $2, active = $3, password_hash = $4 WHERE id = $5',
      [username, roleId, active, hashPassword(password), id]
    );
    // Invalida las demás sesiones del usuario; conserva la sesión actual si se edita a sí mismo.
    await pool.query(
      'DELETE FROM sessions WHERE user_id = $1 AND token <> $2',
      [id, req.user.sessionToken || '']
    );
  } else {
    await pool.query(
      'UPDATE users SET username = $1, role_id = $2, active = $3 WHERE id = $4',
      [username, roleId, active, id]
    );
  }

  res.json({ user: userPayload(await findUser(id)) });
}));

export default router;

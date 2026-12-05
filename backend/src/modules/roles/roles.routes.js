import { Router } from 'express';
import { pool } from '../../db/pool.js';
import { asyncHandler, badRequest, forbidden, notFound } from '../../utils/http.js';
import { verifyPassword } from '../../auth/password.js';
import { ALL_PERMISSIONS, PERMISSION_GROUPS, parsePermissions, sanitizePermissions } from '../../auth/permissions.js';
import { requireAdmin } from '../../middleware/auth.js';

const router = Router();
router.use(requireAdmin);

function rolePayload(row) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    permissions: row.is_admin ? ALL_PERMISSIONS : parsePermissions(row.permissions),
    is_admin: !!row.is_admin,
    user_count: Number(row.user_count || 0),
  };
}

async function verifyAdminPassword(userId, password) {
  const [[admin]] = await pool.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
  if (!admin || !verifyPassword(String(password || ''), admin.password_hash)) {
    throw forbidden('Contraseña de administrador incorrecta.');
  }
}

router.get('/catalog', asyncHandler(async (_req, res) => {
  res.json({ groups: PERMISSION_GROUPS });
}));

router.get('/', asyncHandler(async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT r.*, (SELECT COUNT(*) FROM users u WHERE u.role_id = r.id) AS user_count
     FROM roles r
     ORDER BY r.is_admin DESC, r.id ASC`
  );
  res.json({ roles: rows.map(rolePayload) });
}));

router.post('/', asyncHandler(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (name.length < 2) throw badRequest('El nombre del rol es obligatorio.');
  await verifyAdminPassword(req.user.id, req.body?.admin_password);

  const [[duplicate]] = await pool.query('SELECT id FROM roles WHERE name = $1', [name]);
  if (duplicate) throw badRequest('Ya existe un rol con ese nombre.');

  const permissions = sanitizePermissions(req.body?.permissions);
  const [result] = await pool.query(
    'INSERT INTO roles (code, name, permissions, is_admin) VALUES (NULL, $1, $2, FALSE) RETURNING id',
    [name, JSON.stringify(permissions)]
  );
  const [[row]] = await pool.query(
    `SELECT r.*, (SELECT COUNT(*) FROM users u WHERE u.role_id = r.id) AS user_count
     FROM roles r WHERE r.id = $1`,
    [result.insertId]
  );
  res.status(201).json({ role: rolePayload(row) });
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [[existing]] = await pool.query('SELECT * FROM roles WHERE id = $1', [id]);
  if (!existing) throw notFound('Rol no encontrado.');

  const name = String(req.body?.name ?? existing.name).trim();
  if (name.length < 2) throw badRequest('El nombre del rol es obligatorio.');

  const [[duplicate]] = await pool.query('SELECT id FROM roles WHERE name = $1 AND id <> $2', [name, id]);
  if (duplicate) throw badRequest('Ya existe un rol con ese nombre.');

  const permissions = existing.is_admin
    ? ALL_PERMISSIONS
    : sanitizePermissions(req.body?.permissions);

  await pool.query('UPDATE roles SET name = $1, permissions = $2 WHERE id = $3', [name, JSON.stringify(permissions), id]);
  const [[row]] = await pool.query(
    `SELECT r.*, (SELECT COUNT(*) FROM users u WHERE u.role_id = r.id) AS user_count
     FROM roles r WHERE r.id = $1`,
    [id]
  );
  res.json({ role: rolePayload(row) });
}));

export default router;

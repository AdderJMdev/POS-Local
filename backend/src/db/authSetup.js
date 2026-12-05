import { pool } from './pool.js';
import { ensureSchema } from './schema.js';
import { ALL_PERMISSIONS, DEFAULT_ROLES } from '../auth/permissions.js';

export async function ensureAuthSchema() {
  await ensureSchema();

  for (const role of DEFAULT_ROLES) {
    await pool.query(
      `INSERT INTO roles (code, name, permissions, is_admin)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (code) DO NOTHING`,
      [role.code, role.name, JSON.stringify(role.permissions), !!role.isAdmin]
    );
  }

  // El rol administrador conserva siempre todos los permisos.
  await pool.query(
    `UPDATE roles SET permissions = $1, is_admin = TRUE WHERE code = 'admin'`,
    [JSON.stringify(ALL_PERMISSIONS)]
  );

  await pool.query('DELETE FROM sessions WHERE expires_at <= NOW()');
}

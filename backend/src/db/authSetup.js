import { pool } from './pool.js';
import { hashPassword } from '../auth/password.js';
import { ALL_PERMISSIONS, DEFAULT_ROLES } from '../auth/permissions.js';

export async function ensureAuthSchema() {
  const conn = await pool.getConnection();
  try {
    await conn.query(`CREATE TABLE IF NOT EXISTS roles (
      id BIGINT PRIMARY KEY AUTO_INCREMENT,
      code VARCHAR(40) NULL UNIQUE,
      name VARCHAR(80) NOT NULL,
      permissions TEXT NOT NULL,
      is_admin TINYINT(1) NOT NULL DEFAULT 0,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
    )`);

    await conn.query(`CREATE TABLE IF NOT EXISTS users (
      id BIGINT PRIMARY KEY AUTO_INCREMENT,
      username VARCHAR(60) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      role_id BIGINT NOT NULL,
      active TINYINT(1) NOT NULL DEFAULT 1,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE RESTRICT,
      INDEX idx_users_role (role_id)
    )`);

    await conn.query(`CREATE TABLE IF NOT EXISTS sessions (
      token CHAR(64) PRIMARY KEY,
      user_id BIGINT NOT NULL,
      expires_at DATETIME(3) NOT NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      INDEX idx_sessions_expires (expires_at)
    )`);

    for (const role of DEFAULT_ROLES) {
      const [[existing]] = await conn.query('SELECT id FROM roles WHERE code=?', [role.code]);
      const permissions = JSON.stringify(role.permissions);
      if (!existing) {
        await conn.query(
          'INSERT INTO roles (code, name, permissions, is_admin) VALUES (?, ?, ?, ?)',
          [role.code, role.name, permissions, role.isAdmin]
        );
      } else if (role.isAdmin) {
        await conn.query(
          'UPDATE roles SET permissions=?, is_admin=1 WHERE id=?',
          [JSON.stringify(ALL_PERMISSIONS), existing.id]
        );
      }
    }

    const [[adminRole]] = await conn.query("SELECT id FROM roles WHERE code='admin'");
    const [[anyAdmin]] = await conn.query(
      `SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id WHERE r.is_admin=1 LIMIT 1`
    );
    if (!anyAdmin && adminRole) {
      await conn.query(
        'INSERT INTO users (username, password_hash, role_id, active) VALUES (?, ?, ?, 1)',
        ['admin', hashPassword('123456'), adminRole.id]
      );
    }

    await conn.query('DELETE FROM sessions WHERE expires_at <= NOW(3)');
  } finally {
    conn.release();
  }
}

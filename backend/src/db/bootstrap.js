import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { pool } from './pool.js';
import { ensureAuthSchema } from './authSetup.js';
import { hashPassword } from '../auth/password.js';
import { seedDemoData } from './seedData.js';

export async function ensureBootstrapAdmin() {
  const [[adminRole]] = await pool.query("SELECT id FROM roles WHERE code = 'admin'");
  if (!adminRole) throw new Error('No se encontró el rol administrador.');

  const [[existing]] = await pool.query(
    `SELECT u.id
     FROM users u JOIN roles r ON r.id = u.role_id
     WHERE r.is_admin = TRUE
     LIMIT 1`
  );
  if (existing) return { created: false };

  const configured = env.seedAdminPassword.trim();
  if (configured && configured.length < 12) {
    throw new Error('SEED_ADMIN_PASSWORD debe tener al menos 12 caracteres.');
  }

  const password = configured || crypto.randomBytes(18).toString('base64url');
  await pool.query(
    'INSERT INTO users (username, password_hash, role_id, active) VALUES ($1, $2, $3, TRUE)',
    ['admin', hashPassword(password), adminRole.id]
  );

  return { created: true, generated: !configured, password: configured ? null : password };
}

export async function bootstrapDatabase({ seedDemo = env.seedDemoData } = {}) {
  await ensureAuthSchema();

  const admin = await ensureBootstrapAdmin();
  if (admin.created) {
    console.log(`Administrador inicial creado: admin${admin.generated ? '' : ' (contraseña definida por SEED_ADMIN_PASSWORD)'}`);
    if (admin.generated) {
      console.log('============================================================');
      console.log('Contraseña temporal generada (se muestra una sola vez):');
      console.log(`  ${admin.password}`);
      console.log('Guárdala y cámbiala después de iniciar sesión.');
      console.log('============================================================');
    }
  }

  if (seedDemo) {
    const result = await seedDemoData();
    if (result.inserted) console.log('Datos de demostración insertados.');
  }
}

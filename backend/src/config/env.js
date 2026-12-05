import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnv = path.resolve(__dirname, '../../../.env');
dotenv.config({ path: rootEnv });
dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const configuredSecret = String(process.env.SESSION_SECRET || '').trim();
const sessionSecret = configuredSecret || crypto.randomBytes(32).toString('hex');

if (nodeEnv === 'production' && !configuredSecret) {
  throw new Error('SESSION_SECRET es obligatorio en producción.');
}
if (nodeEnv === 'production' && sessionSecret.length < 32) {
  throw new Error('SESSION_SECRET debe tener al menos 32 caracteres en producción.');
}

const port = Number(process.env.PORT || 3000);

export const env = {
  nodeEnv,
  port,
  databaseUrl: process.env.DATABASE_URL || 'postgresql://localhost:5432/pos_local',
  databaseSsl: process.env.DATABASE_SSL === 'true',
  sessionSecret,
  cookieSecure: process.env.COOKIE_SECURE === undefined
    ? nodeEnv === 'production'
    : process.env.COOKIE_SECURE === 'true',
  frontendOrigin: String(process.env.FRONTEND_ORIGIN || '').trim(),
  appBaseUrl: process.env.APP_BASE_URL || process.env.RENDER_EXTERNAL_URL || `http://localhost:${port}`,
  seedAdminPassword: String(process.env.SEED_ADMIN_PASSWORD || ''),
  seedDemoData: process.env.SEED_DEMO_DATA === 'true',
  maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES || 5 * 1024 * 1024),
};

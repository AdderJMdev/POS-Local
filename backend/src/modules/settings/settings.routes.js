import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { pool } from '../../db/pool.js';
import { env } from '../../config/env.js';
import { asyncHandler, badRequest } from '../../utils/http.js';
import { requirePermission } from '../../middleware/auth.js';

const router = Router();
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => { fs.mkdirSync(env.uploadsDir, { recursive: true }); cb(null, env.uploadsDir); },
  filename: (_req, file, cb) => cb(null, `logo-${Date.now()}${path.extname(file.originalname || '.png')}`),
});
const upload = multer({ storage });

router.get('/', asyncHandler(async (_req, res) => {
  const [rows] = await pool.query('SELECT * FROM settings WHERE id = 1');
  res.json(rows[0] || null);
}));

router.put('/', requirePermission('settings.manage'), asyncHandler(async (req, res) => {
  const { business_name, currency_code, tax_included, tax_rate, address, phone } = req.body || {};
  if (!business_name || String(business_name).trim().length < 2) throw badRequest('El nombre del negocio es obligatorio.');
  const rate = Number(tax_rate ?? 0);
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) throw badRequest('La tasa de impuesto debe estar entre 0 y 100.');
  const currency = (currency_code || 'PEN').toString().slice(0, 3).toUpperCase();
  if (!['PEN', 'USD'].includes(currency)) throw badRequest('Moneda no válida. Selecciona PEN o USD.');
  await pool.query(
    `UPDATE settings SET business_name=?, currency_code=?, tax_included=?, tax_rate=?, address=?, phone=? WHERE id=1`,
    [String(business_name).trim(), currency, tax_included ? 1 : 0, rate, address || null, phone || null]
  );
  const [rows] = await pool.query('SELECT * FROM settings WHERE id = 1');
  res.json(rows[0]);
}));

router.post('/logo', requirePermission('settings.manage'), upload.single('logo'), asyncHandler(async (req, res) => {
  if (!req.file) throw badRequest('No se recibió archivo de logo.');
  const rel = `/uploads/${req.file.filename}`;
  await pool.query('UPDATE settings SET logo_path=? WHERE id=1', [rel]);
  const [rows] = await pool.query('SELECT * FROM settings WHERE id = 1');
  res.json(rows[0]);
}));

export default router;

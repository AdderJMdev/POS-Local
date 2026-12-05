import { Router } from 'express';
import { pool } from '../../db/pool.js';
import { asyncHandler, badRequest } from '../../utils/http.js';
import { requirePermission } from '../../middleware/auth.js';
import { upload } from '../../middleware/upload.js';
import { storeFile } from '../files/files.service.js';

const router = Router();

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
    `UPDATE settings SET business_name = $1, currency_code = $2, tax_included = $3, tax_rate = $4, address = $5, phone = $6 WHERE id = 1`,
    [String(business_name).trim(), currency, !!tax_included, rate, address || null, phone || null]
  );
  const [rows] = await pool.query('SELECT * FROM settings WHERE id = 1');
  res.json(rows[0]);
}));

router.post('/logo', requirePermission('settings.manage'), upload.single('logo'), asyncHandler(async (req, res) => {
  if (!req.file) throw badRequest('No se recibió archivo de logo.');
  const rel = await storeFile(req.file);
  await pool.query('UPDATE settings SET logo_path = $1 WHERE id = 1', [rel]);
  const [rows] = await pool.query('SELECT * FROM settings WHERE id = 1');
  res.json(rows[0]);
}));

export default router;

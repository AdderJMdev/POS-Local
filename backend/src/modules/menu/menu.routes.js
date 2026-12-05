import { Router } from 'express';
import { pool } from '../../db/pool.js';
import { asyncHandler, notFound } from '../../utils/http.js';

const router = Router();

async function loadMenu() {
  const [[settings]] = await pool.query('SELECT business_name, logo_path, currency_code, tax_included, tax_rate, address, phone FROM settings WHERE id=1');
  const [categories] = await pool.query('SELECT id, name, sort_order FROM categories WHERE active = TRUE ORDER BY sort_order ASC, name ASC');
  const [products] = await pool.query(
    `SELECT id, category_id, name, description, price_cents, image_path
     FROM products WHERE active = TRUE ORDER BY name ASC`
  );
  return { business: settings, categories, products };
}

router.get('/', asyncHandler(async (_req, res) => {
  res.json(await loadMenu());
}));

router.get('/:token', asyncHandler(async (req, res) => {
  const { token } = req.params;
  const [[table]] = await pool.query('SELECT id, name, token, active FROM tables WHERE token = $1', [token]);
  if (!table || !table.active) throw notFound('Mesa no encontrada o inactiva.');
  const menu = await loadMenu();
  res.json({ ...menu, table: { id: table.id, name: table.name, token: table.token } });
}));

export default router;

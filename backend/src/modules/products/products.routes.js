import { Router } from 'express';
import { pool } from '../../db/pool.js';
import { asyncHandler, badRequest, notFound } from '../../utils/http.js';
import { toCents } from '../../utils/money.js';
import { requirePermission } from '../../middleware/auth.js';
import { upload } from '../../middleware/upload.js';
import { storeFile } from '../files/files.service.js';

const router = Router();

router.get('/', requirePermission('products.view', 'products.manage', 'orders.view', 'orders.create'), asyncHandler(async (req, res) => {
  const { categoryId, active } = req.query;
  const where = [];
  const params = [];
  const category = Number(categoryId);
  if (Number.isInteger(category) && category > 0) {
    params.push(category);
    where.push(`p.category_id = $${params.length}`);
  }
  if (active === 'true') where.push('p.active = TRUE');
  if (active === 'false') where.push('p.active = FALSE');
  const sql = `SELECT p.*, c.name AS category_name FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY c.sort_order ASC, c.name ASC, p.name ASC`;
  const [rows] = await pool.query(sql, params);
  res.json(rows);
}));

router.post('/', requirePermission('products.manage'), asyncHandler(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const priceCents = toCents(req.body?.price ?? req.body?.price_cents / 100);
  if (!name) throw badRequest('El nombre del producto es obligatorio.');
  if (priceCents === null) throw badRequest('El precio es inválido.');
  const categoryId = req.body?.category_id ? Number(req.body.category_id) : null;
  const description = req.body?.description?.trim() || null;
  const active = req.body?.active !== false;
  const [r] = await pool.query(
    'INSERT INTO products (category_id, name, description, price_cents, active) VALUES ($1, $2, $3, $4, $5) RETURNING id',
    [categoryId, name, description, priceCents, active]
  );
  const [rows] = await pool.query('SELECT * FROM products WHERE id = $1', [r.insertId]);
  res.status(201).json(rows[0]);
}));

router.put('/:id', requirePermission('products.manage'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [[existing]] = await pool.query('SELECT * FROM products WHERE id = $1', [id]);
  if (!existing) throw notFound('Producto no encontrado.');
  const name = String(req.body?.name ?? existing.name).trim();
  const priceRaw = req.body?.price ?? (req.body?.price_cents != null ? req.body.price_cents / 100 : existing.price_cents / 100);
  const priceCents = toCents(priceRaw);
  if (!name) throw badRequest('El nombre del producto es obligatorio.');
  if (priceCents === null) throw badRequest('El precio es inválido.');
  const categoryId = req.body?.category_id === '' ? null : (req.body?.category_id ? Number(req.body.category_id) : existing.category_id);
  const description = req.body?.description !== undefined ? (req.body.description?.trim() || null) : existing.description;
  const active = req.body?.active === undefined ? existing.active : !!req.body.active;
  await pool.query(
    'UPDATE products SET category_id = $1, name = $2, description = $3, price_cents = $4, active = $5 WHERE id = $6',
    [categoryId, name, description, priceCents, active, id]
  );
  const [[row]] = await pool.query('SELECT * FROM products WHERE id = $1', [id]);
  res.json(row);
}));

router.post('/:id/image', requirePermission('products.manage'), upload.single('image'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [[existing]] = await pool.query('SELECT id FROM products WHERE id = $1', [id]);
  if (!existing) throw notFound('Producto no encontrado.');
  if (!req.file) throw badRequest('No se recibió imagen.');
  const rel = await storeFile(req.file);
  await pool.query('UPDATE products SET image_path = $1 WHERE id = $2', [rel, id]);
  const [[row]] = await pool.query('SELECT * FROM products WHERE id = $1', [id]);
  res.json(row);
}));

router.delete('/:id', requirePermission('products.manage'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [r] = await pool.query('UPDATE products SET active = FALSE WHERE id = $1', [id]);
  if (!r.affectedRows) throw notFound('Producto no encontrado.');
  res.json({ ok: true });
}));

export default router;

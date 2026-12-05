import { Router } from 'express';
import { pool } from '../../db/pool.js';
import { asyncHandler, badRequest, notFound } from '../../utils/http.js';
import { requirePermission } from '../../middleware/auth.js';

const router = Router();

router.get('/', requirePermission('products.view', 'products.manage', 'orders.view', 'orders.create'), asyncHandler(async (_req, res) => {
  const [rows] = await pool.query('SELECT * FROM categories ORDER BY sort_order ASC, name ASC');
  res.json(rows);
}));

router.post('/', requirePermission('products.manage'), asyncHandler(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) throw badRequest('El nombre de la categoría es obligatorio.');
  const sortOrder = Number(req.body?.sort_order ?? 0) || 0;
  const active = req.body?.active === false ? 0 : 1;
  const [r] = await pool.query('INSERT INTO categories (name, sort_order, active) VALUES (?, ?, ?)', [name, sortOrder, active]);
  const [rows] = await pool.query('SELECT * FROM categories WHERE id=?', [r.insertId]);
  res.status(201).json(rows[0]);
}));

router.put('/:id', requirePermission('products.manage'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [exist] = await pool.query('SELECT id FROM categories WHERE id=?', [id]);
  if (!exist.length) throw notFound('Categoría no encontrada.');
  const name = String(req.body?.name || '').trim();
  if (!name) throw badRequest('El nombre de la categoría es obligatorio.');
  const sortOrder = Number(req.body?.sort_order ?? 0) || 0;
  const active = req.body?.active === false ? 0 : 1;
  await pool.query('UPDATE categories SET name=?, sort_order=?, active=? WHERE id=?', [name, sortOrder, active, id]);
  const [rows] = await pool.query('SELECT * FROM categories WHERE id=?', [id]);
  res.json(rows[0]);
}));

router.delete('/:id', requirePermission('products.manage'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [r] = await pool.query('DELETE FROM categories WHERE id=?', [id]);
  if (!r.affectedRows) throw notFound('Categoría no encontrada.');
  res.status(204).end();
}));

export default router;

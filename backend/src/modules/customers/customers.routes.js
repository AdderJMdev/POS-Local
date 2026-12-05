import { Router } from 'express';
import { pool } from '../../db/pool.js';
import { asyncHandler, badRequest, notFound } from '../../utils/http.js';
import { requirePermission } from '../../middleware/auth.js';

const router = Router();

router.get('/', requirePermission('customers.view', 'customers.manage', 'orders.view', 'orders.create'), asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim();
  let sql = 'SELECT * FROM customers';
  const params = [];
  if (q) {
    sql += ' WHERE name ILIKE $1 OR phone ILIKE $2 OR tax_id ILIKE $3';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  sql += ' ORDER BY created_at DESC LIMIT 300';
  const [rows] = await pool.query(sql, params);
  res.json(rows);
}));

router.post('/', requirePermission('customers.manage'), asyncHandler(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) throw badRequest('El nombre del cliente es obligatorio.');
  const { phone, email, tax_id, address, notes } = req.body || {};
  const [r] = await pool.query(
    'INSERT INTO customers (name, phone, email, tax_id, address, notes) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
    [name, phone || null, email || null, tax_id || null, address || null, notes || null]
  );
  const [[row]] = await pool.query('SELECT * FROM customers WHERE id = $1', [r.insertId]);
  res.status(201).json(row);
}));

router.put('/:id', requirePermission('customers.manage'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [[existing]] = await pool.query('SELECT * FROM customers WHERE id = $1', [id]);
  if (!existing) throw notFound('Cliente no encontrado.');
  const name = String(req.body?.name ?? existing.name).trim();
  if (!name) throw badRequest('El nombre del cliente es obligatorio.');
  const phone = req.body?.phone ?? existing.phone;
  const email = req.body?.email ?? existing.email;
  const tax_id = req.body?.tax_id ?? existing.tax_id;
  const address = req.body?.address ?? existing.address;
  const notes = req.body?.notes ?? existing.notes;
  await pool.query('UPDATE customers SET name = $1, phone = $2, email = $3, tax_id = $4, address = $5, notes = $6 WHERE id = $7',
    [name, phone || null, email || null, tax_id || null, address || null, notes || null, id]);
  const [[row]] = await pool.query('SELECT * FROM customers WHERE id = $1', [id]);
  res.json(row);
}));

router.delete('/:id', requirePermission('customers.manage'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [r] = await pool.query('DELETE FROM customers WHERE id = $1', [id]);
  if (!r.affectedRows) throw notFound('Cliente no encontrado.');
  res.status(204).end();
}));

export default router;

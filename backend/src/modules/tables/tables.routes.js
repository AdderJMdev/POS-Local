import { Router } from 'express';
import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { pool } from '../../db/pool.js';
import { env } from '../../config/env.js';
import { asyncHandler, badRequest, notFound } from '../../utils/http.js';
import { requirePermission } from '../../middleware/auth.js';

const router = Router();
const newToken = () => crypto.randomBytes(16).toString('hex');

router.get('/', requirePermission('tables.view', 'tables.manage', 'reservations.view', 'reservations.manage', 'orders.view', 'orders.create'), asyncHandler(async (_req, res) => {
  const [rows] = await pool.query('SELECT * FROM tables ORDER BY id ASC');
  const mapped = rows.map((t) => ({ ...t, menu_url: `${env.appBaseUrl.replace(/\/$/, '')}/menu/${t.token}` }));
  res.json(mapped);
}));

router.post('/', requirePermission('tables.manage'), asyncHandler(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) throw badRequest('El nombre de la mesa es obligatorio.');
  const seatsRaw = req.body?.seats;
  const seats = seatsRaw === '' || seatsRaw == null ? null : Number(seatsRaw);
  if (seats !== null && (!Number.isInteger(seats) || seats <= 0)) throw badRequest('Asientos inválidos.');
  const token = newToken();
  const [r] = await pool.query('INSERT INTO tables (name, token, seats, active) VALUES ($1, $2, $3, TRUE) RETURNING id', [name, token, seats]);
  const [[row]] = await pool.query('SELECT * FROM tables WHERE id = $1', [r.insertId]);
  res.status(201).json({ ...row, menu_url: `${env.appBaseUrl.replace(/\/$/, '')}/menu/${row.token}` });
}));

router.put('/:id', requirePermission('tables.manage'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [[existing]] = await pool.query('SELECT * FROM tables WHERE id = $1', [id]);
  if (!existing) throw notFound('Mesa no encontrada.');
  const name = String(req.body?.name ?? existing.name).trim();
  if (!name) throw badRequest('El nombre de la mesa es obligatorio.');
  const seats = req.body?.seats === '' || req.body?.seats == null ? null : Number(req.body.seats);
  if (seats !== null && (!Number.isInteger(seats) || seats <= 0)) throw badRequest('Asientos inválidos.');
  const active = req.body?.active === undefined ? existing.active : !!req.body.active;
  await pool.query('UPDATE tables SET name = $1, seats = $2, active = $3 WHERE id = $4', [name, seats, active, id]);
  const [[row]] = await pool.query('SELECT * FROM tables WHERE id = $1', [id]);
  res.json({ ...row, menu_url: `${env.appBaseUrl.replace(/\/$/, '')}/menu/${row.token}` });
}));

router.post('/:id/regenerate-token', requirePermission('tables.manage'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [[existing]] = await pool.query('SELECT id FROM tables WHERE id = $1', [id]);
  if (!existing) throw notFound('Mesa no encontrada.');
  const token = newToken();
  await pool.query('UPDATE tables SET token = $1 WHERE id = $2', [token, id]);
  const [[row]] = await pool.query('SELECT * FROM tables WHERE id = $1', [id]);
  res.json({ ...row, menu_url: `${env.appBaseUrl.replace(/\/$/, '')}/menu/${row.token}` });
}));

router.get('/:id/qr', requirePermission('tables.view', 'tables.manage', 'reservations.view', 'reservations.manage', 'orders.view', 'orders.create'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [[row]] = await pool.query('SELECT * FROM tables WHERE id = $1', [id]);
  if (!row) throw notFound('Mesa no encontrada.');
  const url = `${env.appBaseUrl.replace(/\/$/, '')}/menu/${row.token}`;
  const dataUrl = await QRCode.toDataURL(url, { margin: 1, width: 320 });
  res.json({ id: row.id, name: row.name, url, qrDataUrl: dataUrl });
}));

router.delete('/:id', requirePermission('tables.manage'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [r] = await pool.query('UPDATE tables SET active = FALSE WHERE id = $1', [id]);
  if (!r.affectedRows) throw notFound('Mesa no encontrada.');
  res.json({ ok: true });
}));

export default router;

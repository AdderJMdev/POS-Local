import { Router } from 'express';
import { pool } from '../../db/pool.js';
import { asyncHandler, badRequest, notFound } from '../../utils/http.js';
import { requirePermission } from '../../middleware/auth.js';

const router = Router();
const STATUSES = ['pending','confirmed','seated','cancelled','completed','no_show'];

router.get('/', requirePermission('reservations.view', 'reservations.manage'), asyncHandler(async (req, res) => {
  const { status, date } = req.query;
  const where = [];
  const params = [];
  if (status && STATUSES.includes(String(status))) { params.push(String(status)); where.push(`r.status = $${params.length}`); }
  if (date) { params.push(String(date)); where.push(`r.reservation_at::date = $${params.length}::date`); }
  const sql = `SELECT r.*, t.name AS table_name FROM reservations r
    LEFT JOIN tables t ON t.id = r.table_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY r.reservation_at ASC, r.id DESC`;
  const [rows] = await pool.query(sql, params);
  res.json(rows);
}));

router.post('/', requirePermission('reservations.manage'), asyncHandler(async (req, res) => {
  const customer_name = String(req.body?.customer_name || '').trim();
  if (!customer_name) throw badRequest('El nombre del cliente es obligatorio.');
  const reservation_at = req.body?.reservation_at;
  if (!reservation_at) throw badRequest('La fecha/hora de la reserva es obligatoria.');
  const party_size = Math.max(1, Number(req.body?.party_size || 1));
  const table_id = req.body?.table_id ? Number(req.body.table_id) : null;
  const status = STATUSES.includes(req.body?.status) ? req.body.status : 'pending';
  const [r] = await pool.query(
    `INSERT INTO reservations (customer_name, customer_phone, party_size, reservation_at, table_id, status, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [customer_name, req.body?.customer_phone || null, party_size, new Date(reservation_at), table_id, status, req.body?.notes || null]
  );
  const [[row]] = await pool.query('SELECT r.*, t.name AS table_name FROM reservations r LEFT JOIN tables t ON t.id=r.table_id WHERE r.id = $1', [r.insertId]);
  res.status(201).json(row);
}));

router.put('/:id', requirePermission('reservations.manage'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [[existing]] = await pool.query('SELECT * FROM reservations WHERE id = $1', [id]);
  if (!existing) throw notFound('Reserva no encontrada.');
  const customer_name = String(req.body?.customer_name ?? existing.customer_name).trim();
  if (!customer_name) throw badRequest('El nombre del cliente es obligatorio.');
  const reservation_at = req.body?.reservation_at ? new Date(req.body.reservation_at) : existing.reservation_at;
  const party_size = Math.max(1, Number(req.body?.party_size ?? existing.party_size));
  const table_id = req.body?.table_id === '' ? null : (req.body?.table_id ? Number(req.body.table_id) : existing.table_id);
  const status = STATUSES.includes(req.body?.status) ? req.body.status : existing.status;
  await pool.query(
    `UPDATE reservations SET customer_name = $1, customer_phone = $2, party_size = $3, reservation_at = $4, table_id = $5, status = $6, notes = $7 WHERE id = $8`,
    [customer_name, req.body?.customer_phone ?? existing.customer_phone ?? null, party_size, reservation_at, table_id, status, req.body?.notes ?? existing.notes ?? null, id]
  );
  const [[row]] = await pool.query('SELECT r.*, t.name AS table_name FROM reservations r LEFT JOIN tables t ON t.id=r.table_id WHERE r.id = $1', [id]);
  res.json(row);
}));

router.patch('/:id/status', requirePermission('reservations.manage'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status || '');
  if (!STATUSES.includes(status)) throw badRequest('Estado de reserva inválido.');
  const [r] = await pool.query('UPDATE reservations SET status = $1 WHERE id = $2', [status, id]);
  if (!r.affectedRows) throw notFound('Reserva no encontrada.');
  const [[row]] = await pool.query('SELECT r.*, t.name AS table_name FROM reservations r LEFT JOIN tables t ON t.id=r.table_id WHERE r.id = $1', [id]);
  res.json(row);
}));

export default router;

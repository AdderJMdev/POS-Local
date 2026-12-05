import { Router } from 'express';
import { pool } from '../../db/pool.js';
import { asyncHandler } from '../../utils/http.js';
import { requirePermission } from '../../middleware/auth.js';

const router = Router();

function normalizeDate(value, fallback) {
  const text = String(value || '');
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : fallback;
}

function range(req) {
  const to = normalizeDate(req.query.to, new Date().toISOString().slice(0,10));
  const from = normalizeDate(req.query.from, new Date(Date.now() - 6*86400000).toISOString().slice(0,10));
  return { from, to };
}

const DATE_FILTER = "(created_at AT TIME ZONE 'UTC')::date BETWEEN $1::date AND $2::date";

router.get('/summary', requirePermission('reports.view'), asyncHandler(async (req, res) => {
  const { from, to } = range(req);
  const params = [from, to];
  const [[summary]] = await pool.query(
    `SELECT
      COUNT(*) AS orders_count,
      COALESCE(SUM(CASE WHEN status = 'paid' THEN total_cents ELSE 0 END), 0) AS paid_total_cents,
      COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_count,
      COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total_cents ELSE 0 END), 0) AS gross_total_cents
     FROM orders
     WHERE ${DATE_FILTER}`, params);

  const [byDay] = await pool.query(
    `SELECT TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
            COUNT(*) AS orders_count,
            COALESCE(SUM(CASE WHEN status = 'paid' THEN total_cents ELSE 0 END), 0) AS paid_total_cents
     FROM orders
     WHERE ${DATE_FILTER}
     GROUP BY TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD')
     ORDER BY day ASC`, params);

  const [byChannel] = await pool.query(
    `SELECT channel,
            COUNT(*) AS orders_count,
            COALESCE(SUM(CASE WHEN status = 'paid' THEN total_cents ELSE 0 END), 0) AS paid_total_cents
     FROM orders
     WHERE ${DATE_FILTER}
     GROUP BY channel
     ORDER BY orders_count DESC`, params);

  const [topProducts] = await pool.query(
    `SELECT oi.product_name,
            SUM(oi.quantity) AS qty,
            SUM(oi.line_total_cents) AS total_cents
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     WHERE (o.created_at AT TIME ZONE 'UTC')::date BETWEEN $1::date AND $2::date AND o.status <> 'cancelled'
     GROUP BY oi.product_name
     ORDER BY qty DESC, total_cents DESC
     LIMIT 10`, params);

  res.json({ from, to, summary, byDay, byChannel, topProducts });
}));

router.get('/export.csv', requirePermission('reports.view'), asyncHandler(async (req, res) => {
  const { from, to } = range(req);
  const [rows] = await pool.query(
    `SELECT o.id, o.created_at, o.status, o.channel, t.name AS table_name, o.customer_name, o.customer_phone,
            o.delivery_address, o.subtotal_cents, o.total_cents
     FROM orders o LEFT JOIN tables t ON t.id = o.table_id
     WHERE ${DATE_FILTER.replace(/created_at/g, 'o.created_at')}
     ORDER BY o.created_at DESC`, [from, to]);
  const header = ['id','fecha','estado','canal','mesa','cliente','telefono','direccion','subtotal_cents','total_cents'];
  const esc = (v) => '"' + String(v ?? '').replace(/"/g,'""') + '"';
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push([r.id, new Date(r.created_at).toISOString(), r.status, r.channel, r.table_name, r.customer_name, r.customer_phone, r.delivery_address, r.subtotal_cents, r.total_cents].map(esc).join(','));
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="reporte-pedidos-${from}-a-${to}.csv"`);
  res.send('\uFEFF' + lines.join('\n'));
}));

export default router;

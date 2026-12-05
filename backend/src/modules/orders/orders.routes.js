import { Router } from 'express';
import { pool } from '../../db/pool.js';
import { asyncHandler, badRequest, forbidden, notFound } from '../../utils/http.js';
import { canAny, requireAuth, requirePermission } from '../../middleware/auth.js';

const router = Router();
const ALLOWED = ['pending', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'paid', 'cancelled'];
const CHANNELS = ['table', 'takeaway', 'delivery'];
const ORDER_READERS = ['orders.view', 'orders.create', 'kitchen.view', 'delivery.view', 'dashboard.view', 'reports.view'];
const STATUS_PERMISSIONS = {
  paid: ['orders.pay'],
  cancelled: ['orders.cancel'],
  delivered: ['orders.status', 'kitchen.status', 'delivery.status'],
  out_for_delivery: ['orders.status', 'kitchen.status', 'delivery.status'],
};

function calcTotals(subtotalCents, settings) {
  const rate = Number(settings?.tax_rate || 0);
  const included = !!settings?.tax_included;
  if (!rate || rate <= 0) return { subtotal_cents: subtotalCents, total_cents: subtotalCents, tax_cents: 0 };
  if (included) {
    // subtotal already includes tax; extract tax portion for reporting
    const base = Math.round(subtotalCents / (1 + rate / 100));
    const tax = subtotalCents - base;
    return { subtotal_cents: base, total_cents: subtotalCents, tax_cents: tax };
  }
  const tax = Math.round(subtotalCents * (rate / 100));
  return { subtotal_cents: subtotalCents, total_cents: subtotalCents + tax, tax_cents: tax };
}

function inClause(values) {
  return values.map((_, index) => `$${index + 1}`).join(', ');
}

async function fetchOrder(id) {
  const [[order]] = await pool.query(
    `SELECT o.*, t.name AS table_name, t.token AS table_token,
            c.name AS customer_name_rel, c.tax_id AS customer_tax_id
     FROM orders o
     LEFT JOIN tables t ON t.id = o.table_id
     LEFT JOIN customers c ON c.id = o.customer_id
     WHERE o.id = $1`, [id]
  );
  if (!order) return null;
  const [items] = await pool.query('SELECT * FROM order_items WHERE order_id = $1 ORDER BY id ASC', [id]);
  return { ...order, items };
}

router.get('/', requirePermission(...ORDER_READERS), asyncHandler(async (req, res) => {
  const { status, channel } = req.query;
  const where = [];
  const params = [];
  if (status) {
    const statuses = String(status).split(',').map(s => s.trim()).filter(s => ALLOWED.includes(s));
    if (statuses.length) {
      const start = params.length;
      statuses.forEach(s => params.push(s));
      where.push(`o.status IN (${statuses.map((_, i) => `$${start + i + 1}`).join(', ')})`);
    }
  }
  if (channel && CHANNELS.includes(String(channel))) {
    params.push(String(channel));
    where.push(`o.channel = $${params.length}`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [orders] = await pool.query(
    `SELECT o.*, t.name AS table_name, c.name AS customer_name_rel
     FROM orders o
     LEFT JOIN tables t ON t.id = o.table_id
     LEFT JOIN customers c ON c.id = o.customer_id
     ${whereSql}
     ORDER BY o.created_at DESC LIMIT 300`, params
  );
  const ids = orders.map(o => o.id);
  let items = [];
  if (ids.length) {
    const [rows] = await pool.query(`SELECT * FROM order_items WHERE order_id IN (${inClause(ids)}) ORDER BY id ASC`, ids);
    items = rows;
  }
  const byOrder = new Map();
  for (const it of items) {
    if (!byOrder.has(it.order_id)) byOrder.set(it.order_id, []);
    byOrder.get(it.order_id).push(it);
  }
  res.json(orders.map(o => ({ ...o, items: byOrder.get(o.id) || [] })));
}));

router.get('/:id', requirePermission(...ORDER_READERS), asyncHandler(async (req, res) => {
  const order = await fetchOrder(Number(req.params.id));
  if (!order) throw notFound('Pedido no encontrado.');
  res.json(order);
}));

router.post('/', asyncHandler(async (req, res) => {
  const { tableToken, table_id, customerNote, items, channel, customer_name, customer_phone, delivery_address, customer_id } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) throw badRequest('El pedido debe tener al menos un producto.');

  const requestedChannel = CHANNELS.includes(channel) ? channel : (tableToken || table_id ? 'table' : 'takeaway');
  let tableId = null;
  if (tableToken) {
    const [[table]] = await pool.query('SELECT id, active, name FROM tables WHERE token = $1', [String(tableToken)]);
    if (!table || !table.active) throw badRequest('Mesa no válida o inactiva.');
    tableId = table.id;
  } else if (table_id) {
    const [[table]] = await pool.query('SELECT id, active FROM tables WHERE id = $1', [Number(table_id)]);
    if (!table || !table.active) throw badRequest('Mesa no válida o inactiva.');
    tableId = table.id;
  }

  if (requestedChannel === 'table' && !tableId) throw badRequest('Selecciona una mesa para pedido en mesa.');
  if (requestedChannel === 'delivery') {
    if (!String(customer_name || '').trim()) throw badRequest('El nombre del cliente es obligatorio para delivery.');
    if (!String(customer_phone || '').trim()) throw badRequest('El teléfono es obligatorio para delivery.');
    if (!String(delivery_address || '').trim()) throw badRequest('La dirección de entrega es obligatoria para delivery.');
  }
  if (requestedChannel === 'takeaway') {
    // optional customer name/phone
  }

  const normalized = [];
  for (const it of items) {
    const productId = Number(it.productId ?? it.product_id);
    const quantity = Number(it.quantity);
    if (!Number.isInteger(productId) || productId <= 0) throw badRequest('Producto inválido en el pedido.');
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 99) throw badRequest('Cantidad inválida en el pedido.');
    normalized.push({ productId, quantity, note: (it.note || '').toString().slice(0, 255) || null });
  }

  const ids = [...new Set(normalized.map(n => n.productId))];
  const [prodRows] = await pool.query(`SELECT id, name, price_cents, active FROM products WHERE id IN (${inClause(ids)})`, ids);
  const prodMap = new Map(prodRows.map(p => [Number(p.id), p]));
  for (const n of normalized) {
    const p = prodMap.get(n.productId);
    if (!p || !p.active) throw badRequest(`Producto no disponible (ID ${n.productId}).`);
  }

  let subtotal = 0;
  const lines = normalized.map(n => {
    const p = prodMap.get(n.productId);
    const lineTotal = p.price_cents * n.quantity;
    subtotal += lineTotal;
    return { product_id: p.id, product_name: p.name, unit_price_cents: p.price_cents, quantity: n.quantity, line_total_cents: lineTotal, item_note: n.note };
  });

  const [[settings]] = await pool.query('SELECT tax_rate, tax_included FROM settings WHERE id = 1');
  const totals = calcTotals(subtotal, settings);

  let customerId = null;
  if (customer_id) {
    const [[c]] = await pool.query('SELECT id FROM customers WHERE id = $1', [Number(customer_id)]);
    if (c) customerId = c.id;
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [r] = await conn.query(
      `INSERT INTO orders (table_id, customer_id, channel, status, customer_name, customer_phone, delivery_address, customer_note, subtotal_cents, tax_cents, total_cents)
       VALUES ($1, $2, $3, 'pending', $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
      [tableId, customerId, requestedChannel,
       (customer_name || '').toString().slice(0,150) || null,
       (customer_phone || '').toString().slice(0,50) || null,
       (delivery_address || '').toString().slice(0,255) || null,
       (customerNote || '').toString().slice(0, 500) || null,
       totals.subtotal_cents, totals.tax_cents, totals.total_cents]
    );
    const orderId = r.insertId;
    for (const line of lines) {
      await conn.query(
        `INSERT INTO order_items (order_id, product_id, product_name, unit_price_cents, quantity, line_total_cents, item_note)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [orderId, line.product_id, line.product_name, line.unit_price_cents, line.quantity, line.line_total_cents, line.item_note]
      );
    }
    await conn.commit();
    const order = await fetchOrder(orderId);
    const io = req.app.get('io');
    if (io) io.emit('orders:created', { order });
    res.status(201).json(order);
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}));

router.patch('/:id/status', requireAuth, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status || '');
  if (!ALLOWED.includes(status)) throw badRequest('Estado de pedido inválido.');
  const allowed = STATUS_PERMISSIONS[status] || ['orders.status', 'kitchen.status', 'delivery.status'];
  if (!canAny(req.user, allowed)) throw forbidden('No tienes permiso para cambiar el pedido a este estado.');
  const [[existing]] = await pool.query('SELECT id, status FROM orders WHERE id = $1', [id]);
  if (!existing) throw notFound('Pedido no encontrado.');
  if (status === 'paid') {
    await pool.query('UPDATE orders SET status = $1, paid_at = COALESCE(paid_at, NOW()) WHERE id = $2', [status, id]);
  } else {
    await pool.query('UPDATE orders SET status = $1 WHERE id = $2', [status, id]);
  }
  const order = await fetchOrder(id);
  const io = req.app.get('io');
  if (io) io.emit('orders:updated', { order });
  res.json(order);
}));

router.patch('/:id/customer', requirePermission('orders.view', 'orders.create', 'customers.manage'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { customer_id, customer_name, customer_phone } = req.body || {};
  const [[existing]] = await pool.query('SELECT id FROM orders WHERE id = $1', [id]);
  if (!existing) throw notFound('Pedido no encontrado.');
  let customerId = null;
  if (customer_id) {
    const [[c]] = await pool.query('SELECT id FROM customers WHERE id = $1', [Number(customer_id)]);
    if (c) customerId = c.id;
  }
  await pool.query('UPDATE orders SET customer_id = $1, customer_name = $2, customer_phone = $3 WHERE id = $4', [
    customerId,
    (customer_name || '').toString().slice(0,150) || null,
    (customer_phone || '').toString().slice(0,50) || null,
    id
  ]);
  res.json(await fetchOrder(id));
}));

export default router;

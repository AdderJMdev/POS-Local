import { Router } from 'express';
import { pool } from '../../db/pool.js';
import { asyncHandler, badRequest } from '../../utils/http.js';
import { requireAdmin } from '../../middleware/auth.js';

const router = Router();
router.use(requireAdmin);

const SECTIONS = {
  orders: {
    label: 'Pedidos',
    description: 'Pedidos e ítems de pedido',
    countSql: 'SELECT COUNT(*) AS c FROM orders',
    statements: ['DELETE FROM order_items', 'DELETE FROM orders'],
    resetTables: ['order_items', 'orders'],
  },
  reservations: {
    label: 'Reservas',
    description: 'Reservas registradas',
    countSql: 'SELECT COUNT(*) AS c FROM reservations',
    statements: ['DELETE FROM reservations'],
    resetTables: ['reservations'],
  },
  customers: {
    label: 'Clientes',
    description: 'Clientes guardados',
    countSql: 'SELECT COUNT(*) AS c FROM customers',
    statements: ['DELETE FROM customers'],
    resetTables: ['customers'],
  },
  products: {
    label: 'Productos',
    description: 'Productos de la carta',
    countSql: 'SELECT COUNT(*) AS c FROM products',
    statements: ['DELETE FROM products'],
    resetTables: ['products'],
  },
  categories: {
    label: 'Categorías',
    description: 'Categorías de productos',
    countSql: 'SELECT COUNT(*) AS c FROM categories',
    statements: ['DELETE FROM categories'],
    resetTables: ['categories'],
  },
  tables: {
    label: 'Mesas',
    description: 'Mesas y sus códigos QR',
    countSql: 'SELECT COUNT(*) AS c FROM tables',
    statements: ['DELETE FROM tables'],
    resetTables: ['tables'],
  },
  files: {
    label: 'Archivos',
    description: 'Logos e imágenes de productos',
    countSql: 'SELECT COUNT(*) AS c FROM files',
    statements: ['DELETE FROM files'],
    resetTables: ['files'],
  },
};

router.get('/sections', asyncHandler(async (_req, res) => {
  const sections = await Promise.all(
    Object.entries(SECTIONS).map(async ([key, section]) => {
      const [[row]] = await pool.query(section.countSql);
      return {
        key,
        label: section.label,
        description: section.description,
        count: Number(row.c) || 0,
      };
    })
  );
  res.json({ sections });
}));

router.post('/clear', asyncHandler(async (req, res) => {
  const key = String(req.body?.section || '');
  const section = SECTIONS[key];
  if (!section) throw badRequest('Sección no válida.');

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const sql of section.statements) await conn.query(sql);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  // Reinicia los contadores de ID (fuera de la transacción).
  for (const table of section.resetTables) {
    try { await pool.query(`ALTER TABLE "${table}" ALTER COLUMN id RESTART WITH 1`); } catch { /* noop */ }
  }

  res.json({ ok: true, section: key, label: section.label });
}));

export default router;

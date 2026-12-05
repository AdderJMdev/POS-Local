import crypto from 'node:crypto';
import { pool } from './pool.js';

function newTableToken() {
  return crypto.randomBytes(16).toString('hex');
}

export async function seedDemoData() {
  const [[count]] = await pool.query(
    `SELECT (SELECT COUNT(*) FROM categories) +
            (SELECT COUNT(*) FROM products) +
            (SELECT COUNT(*) FROM tables) AS c`
  );
  if (Number(count.c) > 0) {
    return { inserted: false };
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const categories = [
      ['Bebidas', 1],
      ['Comidas', 2],
      ['Postres', 3],
    ];
    const categoryIds = [];
    for (const [name, sortOrder] of categories) {
      const [r] = await conn.query(
        'INSERT INTO categories (name, sort_order, active) VALUES ($1, $2, TRUE) RETURNING id',
        [name, sortOrder]
      );
      categoryIds.push(r.insertId);
    }

    const products = [
      [categoryIds[0], 'Agua fresca', 'Jamaica o horchata', 3500],
      [categoryIds[0], 'Limonada', 'Natural', 3000],
      [categoryIds[1], 'Hamburguesa clásica', 'Con papas', 12000],
      [categoryIds[1], 'Ensalada César', 'Pollo, lechuga, aderezo', 9500],
      [categoryIds[2], 'Flan casero', 'Porción individual', 4500],
    ];
    for (const [categoryId, name, description, priceCents] of products) {
      await conn.query(
        'INSERT INTO products (category_id, name, description, price_cents, active) VALUES ($1, $2, $3, $4, TRUE)',
        [categoryId, name, description, priceCents]
      );
    }

    for (const name of ['Mesa 1', 'Mesa 2', 'Mesa 3', 'Barra 1', 'Para llevar']) {
      await conn.query(
        'INSERT INTO tables (name, token, active) VALUES ($1, $2, TRUE)',
        [name, newTableToken()]
      );
    }

    await conn.commit();
    return { inserted: true };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

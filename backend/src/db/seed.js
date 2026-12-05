import crypto from 'node:crypto';
import mysql from 'mysql2/promise';
import { env } from '../config/env.js';

function token() { return crypto.randomBytes(16).toString('hex'); }

async function main() {
  const conn = await mysql.createConnection({
    host: env.db.host, port: env.db.port, user: env.db.user, password: env.db.password, database: env.db.name,
  });
  const [[{ c }]] = await conn.query('SELECT COUNT(*) AS c FROM categories');
  if (Number(c) > 0) {
    console.log('Seed omitido: ya existen datos.');
    await conn.end();
    return;
  }
  const [catRes] = await conn.query(`INSERT INTO categories (name, sort_order, active) VALUES
    ('Bebidas', 1, 1), ('Comidas', 2, 1), ('Postres', 3, 1)`);
  const firstCatId = catRes.insertId;
  await conn.query(`INSERT INTO products (category_id, name, description, price_cents, active) VALUES
    (?, 'Agua fresca', 'Jamaica o horchata', 3500, 1),
    (?, 'Limonada', 'Natural', 3000, 1),
    (?, 'Hamburguesa clásica', 'Con papas', 12000, 1),
    (?, 'Ensalada César', 'Pollo, lechuga, aderezo', 9500, 1),
    (?, 'Flan casero', 'Porción individual', 4500, 1)`,
    [firstCatId, firstCatId, firstCatId + 1, firstCatId + 1, firstCatId + 2]);

  const tables = ['Mesa 1','Mesa 2','Mesa 3','Barra 1','Para llevar'];
  for (const name of tables) {
    await conn.query('INSERT INTO tables (name, token, active) VALUES (?, ?, 1)', [name, token()]);
  }
  console.log('Datos de ejemplo insertados.');
  await conn.end();
}

main().catch((err) => { console.error('Error en seed:', err.message); process.exit(1); });

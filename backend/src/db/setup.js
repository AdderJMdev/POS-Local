import mysql from 'mysql2/promise';
import { env } from '../config/env.js';

const schemaSql = [
  `CREATE TABLE IF NOT EXISTS settings (
    id TINYINT PRIMARY KEY,
    business_name VARCHAR(120) NOT NULL DEFAULT 'Mi Restaurante',
    logo_path VARCHAR(255) NULL,
    currency_code VARCHAR(3) NOT NULL DEFAULT 'PEN',
    tax_included TINYINT(1) NOT NULL DEFAULT 1,
    tax_rate DECIMAL(5,2) NOT NULL DEFAULT 0,
    address VARCHAR(255) NULL,
    phone VARCHAR(50) NULL,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
  )`,
  `CREATE TABLE IF NOT EXISTS categories (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
  )`,
  `CREATE TABLE IF NOT EXISTS products (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    category_id BIGINT NULL,
    name VARCHAR(150) NOT NULL,
    description TEXT NULL,
    price_cents INT NOT NULL,
    image_path VARCHAR(255) NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
    INDEX idx_products_category_active (category_id, active)
  )`,
  `CREATE TABLE IF NOT EXISTS tables (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL,
    token CHAR(32) NOT NULL UNIQUE,
    seats INT NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
  )`,
  `CREATE TABLE IF NOT EXISTS customers (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(50) NULL,
    email VARCHAR(150) NULL,
    tax_id VARCHAR(60) NULL,
    address VARCHAR(255) NULL,
    notes VARCHAR(255) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    INDEX idx_customers_name (name)
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    table_id BIGINT NULL,
    customer_id BIGINT NULL,
    channel ENUM('table','takeaway','delivery') NOT NULL DEFAULT 'table',
    status ENUM('pending','preparing','ready','delivered','paid','cancelled') NOT NULL DEFAULT 'pending',
    customer_name VARCHAR(150) NULL,
    customer_phone VARCHAR(50) NULL,
    delivery_address VARCHAR(255) NULL,
    customer_note VARCHAR(500) NULL,
    subtotal_cents INT NOT NULL,
    tax_cents INT NOT NULL DEFAULT 0,
    total_cents INT NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    paid_at DATETIME(3) NULL,
    CONSTRAINT fk_orders_table FOREIGN KEY (table_id) REFERENCES tables(id) ON DELETE SET NULL,
    CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
    INDEX idx_orders_status_created (status, created_at),
    INDEX idx_orders_table_created (table_id, created_at),
    INDEX idx_orders_channel_created (channel, created_at)
  )`,
  `CREATE TABLE IF NOT EXISTS order_items (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    order_id BIGINT NOT NULL,
    product_id BIGINT NULL,
    product_name VARCHAR(150) NOT NULL,
    unit_price_cents INT NOT NULL,
    quantity INT NOT NULL,
    line_total_cents INT NOT NULL,
    item_note VARCHAR(255) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    CONSTRAINT fk_order_items_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
    INDEX idx_order_items_order (order_id)
  )`,
  `CREATE TABLE IF NOT EXISTS reservations (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    customer_name VARCHAR(150) NOT NULL,
    customer_phone VARCHAR(50) NULL,
    party_size INT NOT NULL DEFAULT 2,
    reservation_at DATETIME NOT NULL,
    table_id BIGINT NULL,
    status ENUM('pending','confirmed','seated','cancelled','completed','no_show') NOT NULL DEFAULT 'pending',
    notes VARCHAR(500) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT fk_reservations_table FOREIGN KEY (table_id) REFERENCES tables(id) ON DELETE SET NULL,
    INDEX idx_reservations_at (reservation_at),
    INDEX idx_reservations_status (status)
  )`,
];

async function ensureColumn(conn, table, column, ddl) {
  const [rows] = await conn.query(
    `SELECT COUNT(*) AS c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? AND COLUMN_NAME=?`,
    [env.db.name, table, column]
  );
  if (Number(rows[0].c) === 0) {
    await conn.query(`ALTER TABLE \`${table}\` ADD COLUMN ${ddl}`);
    console.log(`Columna agregada: ${table}.${column}`);
  }
}

async function ensureOrderChannelEnum(conn) {
  const [rows] = await conn.query(
    `SELECT COLUMN_TYPE AS t FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='orders' AND COLUMN_NAME='channel'`,
    [env.db.name]
  );
  const t = rows[0]?.t || '';
  if (t && !t.includes("'delivery'")) {
    await conn.query(`ALTER TABLE orders MODIFY COLUMN channel ENUM('table','takeaway','delivery') NOT NULL DEFAULT 'table'`);
    console.log('Enum orders.channel actualizado (takeaway/delivery).');
  }
}

async function ensureOrderStatusEnum(conn) {
  const [rows] = await conn.query(
    `SELECT COLUMN_TYPE AS t FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='orders' AND COLUMN_NAME='status'`,
    [env.db.name]
  );
  const t = rows[0]?.t || '';
  if (t && !t.includes("'out_for_delivery'")) {
    await conn.query(`ALTER TABLE orders MODIFY COLUMN status ENUM('pending','preparing','ready','out_for_delivery','delivered','paid','cancelled') NOT NULL DEFAULT 'pending'`);
    console.log('Enum orders.status actualizado (out_for_delivery).');
  }
}

async function main() {
  const conn = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    multipleStatements: true,
  });
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${env.db.name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.query(`USE \`${env.db.name}\``);
  for (const sql of schemaSql) {
    await conn.query(sql);
  }
  // Migrations for existing MVP DB
  await ensureColumn(conn, 'settings', 'tax_rate', 'tax_rate DECIMAL(5,2) NOT NULL DEFAULT 0');
  await ensureColumn(conn, 'orders', 'customer_id', 'customer_id BIGINT NULL');
  await ensureColumn(conn, 'orders', 'customer_name', 'customer_name VARCHAR(150) NULL');
  await ensureColumn(conn, 'orders', 'customer_phone', 'customer_phone VARCHAR(50) NULL');
  await ensureColumn(conn, 'orders', 'delivery_address', 'delivery_address VARCHAR(255) NULL');
  await ensureColumn(conn, 'orders', 'tax_cents', 'tax_cents INT NOT NULL DEFAULT 0');
  await ensureOrderChannelEnum(conn);
  await ensureOrderStatusEnum(conn);
  // FK/index for customer_id may already exist; ignore errors
  try { await conn.query('ALTER TABLE orders ADD CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL'); } catch {}
  try { await conn.query('CREATE INDEX idx_orders_channel_created ON orders (channel, created_at)'); } catch {}
  await conn.query(`INSERT INTO settings (id, business_name, currency_code, tax_included, tax_rate)
    VALUES (1, 'Mi Restaurante', 'PEN', 1, 0)
    ON DUPLICATE KEY UPDATE id = id`);
  await conn.end();
  console.log(`Base de datos lista: ${env.db.name}`);
}

main().catch((err) => {
  console.error('Error al preparar la base de datos:', err.message);
  process.exit(1);
});

import pg from 'pg';
import { env } from '../config/env.js';

const { Pool, types } = pg;

// En este POS los IDs y conteos caben holgadamente en Number.
types.setTypeParser(20, (value) => Number(value));

const rawPool = new Pool({
  connectionString: env.databaseUrl,
  ssl: env.databaseSsl ? { rejectUnauthorized: false } : false,
  max: Number(process.env.PG_POOL_MAX || 10),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

rawPool.on('error', (err) => {
  console.error('Error inesperado en PostgreSQL:', err.message);
});

const SELECT_RE = /^\s*(select|with|show|explain|values)\b/i;

function shapeResult(sql, result) {
  if (Array.isArray(result)) {
    // Scripts con varias sentencias (por ejemplo, el esquema).
    const last = result[result.length - 1] || { rows: [], fields: [], rowCount: 0 };
    return shapeResult(sql, last);
  }

  if (SELECT_RE.test(sql)) {
    return [result.rows, result.fields];
  }

  return [{
    insertId: result.rows?.[0]?.id ?? null,
    affectedRows: result.rowCount ?? 0,
    rowCount: result.rowCount ?? 0,
  }, result.fields];
}

async function runQuery(target, sql, params = []) {
  const result = await target.query(sql, params);
  return shapeResult(sql, result);
}

class PgConnection {
  constructor(client) {
    this.client = client;
  }

  query(sql, params = []) {
    return runQuery(this.client, sql, params);
  }

  async beginTransaction() {
    await this.client.query('BEGIN');
  }

  async commit() {
    await this.client.query('COMMIT');
  }

  async rollback() {
    try { await this.client.query('ROLLBACK'); } catch { /* la transacción ya pudo haberse cerrado */ }
  }

  release() {
    this.client.release();
  }
}

export const pool = {
  query(sql, params = []) {
    return runQuery(rawPool, sql, params);
  },

  async getConnection() {
    const client = await rawPool.connect();
    return new PgConnection(client);
  },

  // Ejecuta scripts sin parámetros (esquema idempotente).
  exec(sql) {
    return rawPool.query(sql);
  },

  async end() {
    await rawPool.end();
  },
};

export async function pingDb() {
  const [rows] = await pool.query('SELECT 1 AS ok');
  return Number(rows[0]?.ok) === 1;
}

export async function closePool() {
  await rawPool.end();
}

import { pool } from '../../db/pool.js';

export async function storeFile(file) {
  if (!file?.buffer) return null;
  const [result] = await pool.query(
    `INSERT INTO files (filename, mime, size, data)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [String(file.originalname || '').slice(0, 255) || null, file.mimetype, file.size, file.buffer]
  );
  return `/api/files/${result.insertId}`;
}

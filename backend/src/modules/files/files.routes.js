import { Router } from 'express';
import { pool } from '../../db/pool.js';
import { asyncHandler, notFound } from '../../utils/http.js';

const router = Router();

router.get('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw notFound('Archivo no encontrado.');

  const [[file]] = await pool.query('SELECT mime, data FROM files WHERE id = $1', [id]);
  if (!file) throw notFound('Archivo no encontrado.');

  res.setHeader('Content-Type', file.mime || 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(file.data);
}));

export default router;

import { Router } from 'express';
import { pingDb } from '../../db/pool.js';
import { asyncHandler } from '../../utils/http.js';

const router = Router();
router.get('/', asyncHandler(async (_req, res) => {
  let db = false;
  try { db = await pingDb(); } catch { /* la respuesta indica el estado sin exponer detalles */ }
  res.status(db ? 200 : 503).json({ status: db ? 'ok' : 'degraded', db, name: 'pos-local' });
}));
export default router;

import { Router } from 'express';
import { pingDb } from '../../db/pool.js';
import { asyncHandler } from '../../utils/http.js';

const router = Router();
router.get('/', asyncHandler(async (_req, res) => {
  const db = await pingDb();
  res.json({ ok: true, db, name: 'pos-local' });
}));
export default router;

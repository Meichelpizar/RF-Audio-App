import { Router } from 'express';
import { adminDb } from '../config/supabase.js';

const router = Router();
router.get('/', (_req, res) => {
  res.json({ status: 'ok', service: 'RF AUDIO API', configured: Boolean(adminDb) });
});
export default router;

import { Router } from 'express';
import { getDbHealth } from '../lib/db.js';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res) => {
  const databases = await getDbHealth();
  res.json({
    ok: databases[0]?.status === 'connected',
    db: databases[0]?.status ?? 'disconnected',
    databases,
  });
});

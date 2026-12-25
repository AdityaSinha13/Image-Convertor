import { Router } from 'express';
import { databaseReady } from '../config/database';
import { env } from '../config/environment';
import { redis, redisReady } from '../config/redis';
import { authenticate } from '../middleware/authenticate';
import { authorize } from '../middleware/authorize';

/** Whether the parts of the server work. The full control panel is a later milestone. */
export const adminRoutes = Router()
  .use(authenticate, authorize('admin', 'superadmin'))
  .get('/status', (_req, res) => {
    res.json({
      database: databaseReady() ? 'ready' : 'down',
      redis: redis ? (redisReady() ? 'ready' : 'down') : 'not used',
      email: env.BREVO_API_KEY ? 'brevo' : 'smtp',
      startedAt: new Date(Date.now() - process.uptime() * 1000).toISOString(),
    });
  });

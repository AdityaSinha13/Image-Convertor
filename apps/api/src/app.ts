import express, { type Express } from 'express';
import helmet from 'helmet';
import { databaseReady } from './config/database';
import { env, production } from './config/environment';
import { answerErrors, noSuchRoute } from './middleware/errors';
import { limitAll } from './middleware/rateLimit';
import { sameOrigin } from './middleware/sameOrigin';
import { adminRoutes } from './routes/admin.routes';
import { authRoutes } from './routes/auth.routes';
import { userRoutes } from './routes/user.routes';
import { webRoutes } from './web';

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);
  app.set('query parser', 'simple');
  // Each kind of page sets its own content policy in web.ts
  app.use(
    helmet({
      contentSecurityPolicy: false,
      hsts: production && { includeSubDomains: false },
      referrerPolicy: { policy: 'no-referrer' },
    }),
  );

  app.get('/api/health', (_req, res) => {
    const ok = databaseReady();
    res.status(ok ? 200 : 503).json({ status: ok ? 'ok' : 'starting' });
  });

  const api = express.Router();
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    // Addresses only. Bodies hold passwords and codes, so they are never written down.
    if (env.NODE_ENV !== 'test') {
      const start = performance.now();
      const { method, path } = req;
      res.on('finish', () =>
        console.info(`${method} /api/v1${path} ${res.statusCode} ${Math.round(performance.now() - start)} ms`),
      );
    }
    next();
  });
  api.use(
    helmet.contentSecurityPolicy({
      useDefaults: false,
      directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
    }),
  );
  api.use(limitAll, sameOrigin, express.json({ limit: '100kb', type: 'application/json' }));
  api.use('/auth', authRoutes);
  api.use('/users', userRoutes);
  api.use('/admin', adminRoutes);
  api.use(noSuchRoute);
  app.use('/api/v1', api);

  app.use(webRoutes());
  app.use(noSuchRoute);
  app.use(answerErrors);
  return app;
}

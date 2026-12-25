/* Serves the finished app from the same address as the server. That keeps the cookie first-party, and it lets the server
   itself, not only the page, decide who gets the workspace. */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import express, { type RequestHandler, type Router } from 'express';
import helmet from 'helmet';
import { env, production } from './config/environment';
import { whoIs } from './middleware/authenticate';

const root = [resolve(import.meta.dirname, '../../..'), process.cwd()].find((d) =>
  existsSync(join(d, 'pnpm-workspace.yaml')),
);
const WEB = env.WEB_DIR || join(root ?? '.', 'apps/web/dist');
const OLD = env.V2_DIR || join(root ?? '.', 'v2');

const policy = (extra: Record<string, string[]> = {}) =>
  helmet.contentSecurityPolicy({
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      // WebAssembly runs the image codecs
      scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
      workerSrc: ["'self'", 'blob:'],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'blob:', 'data:'],
      mediaSrc: ["'self'", 'blob:'],
      fontSrc: ["'self'", 'data:'],
      connectSrc: ["'self'", 'blob:', 'data:'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      ...(production && { upgradeInsecureRequests: [] }),
      ...extra,
    },
  });

/** Pages go to the sign-in screen and come back afterwards. Anything else, a frame included, gets a plain 401. */
const membersOnly: RequestHandler = async (req, res, next) => {
  const opened = await whoIs(req, res);
  if (opened) {
    res.locals.auth = opened;
    return next();
  }
  res.set('Cache-Control', 'no-store');
  if (
    req.method === 'GET' &&
    // The sign-in page does not open in a frame. The app around the frame sends the person there.
    req.get('sec-fetch-dest') !== 'iframe' &&
    req.accepts(['html', 'json']) === 'html' &&
    !/\.\w+$/.test(req.path.replace(/\.html$/, ''))
  )
    return res.redirect(
      302,
      req.originalUrl === '/app' ? '/login' : `/login?next=${encodeURIComponent(req.originalUrl)}`,
    );
  res.status(401).type('text').send('Sign in to continue.');
};

/* PixelVolt 2.0 keeps its work in one browser database for everybody. This gives each account its own, without
   changing a file of 2.0: it is loaded first and puts the account in front of every name. */
const keepApart = (userId: string) => `(() => {
  // Its offline copy would stay open to anyone in this browser after signing out
  delete Navigator.prototype.serviceWorker;
  const mine = (name) => '${userId}:' + name;
  const f = IDBFactory.prototype;
  const { open, deleteDatabase, databases } = f;
  f.open = function (name, ...rest) { return open.call(this, mine(name), ...rest); };
  f.deleteDatabase = function (name) { return deleteDatabase.call(this, mine(name)); };
  if (databases) f.databases = async function () {
    return (await databases.call(this)).filter((d) => d.name.startsWith(mine(''))).map((d) => ({ ...d, name: d.name.slice(mine('').length) }));
  };
  const s = Storage.prototype;
  const { getItem, setItem, removeItem } = s;
  const key = (store, k) => (store === localStorage ? mine(k) : k);
  s.getItem = function (k) { return getItem.call(this, key(this, k)); };
  s.setItem = function (k, v) { return setItem.call(this, key(this, k), v); };
  s.removeItem = function (k) { return removeItem.call(this, key(this, k)); };
})();`;

function versionTwo(): Router {
  const page = readFileSync(join(OLD, 'index.html'), 'utf8').replace(
    '<head>',
    '<head><script src="account.js"></script>',
  );
  return (
    express
      .Router({ strict: true })
      .use(membersOnly)
      // It was written before this server existed, with a few scripts inside the page, and its HEIC
      // reader writes code while it runs
      // The app shows its tools in a frame
      .use(
        policy({
          scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", 'blob:'],
          frameAncestors: ["'self'"],
        }),
      )
      .get('/account.js', (_req, res) => {
        res
          .set('Cache-Control', 'no-store')
          .type('js')
          .send(keepApart(res.locals.auth.user.id as string));
      })
      .get('/sw.js', (_req, res) => void res.status(404).end())
      .get(['/', '/index.html'], (_req, res) => void res.set('Cache-Control', 'no-store').type('html').send(page))
      .use(
        express.static(OLD, { index: false, setHeaders: (res) => void res.set('Cache-Control', 'private, no-cache') }),
      )
  );
}

/** Nothing is served when the app has not been built, as while developing. */
export function webRoutes(): Router {
  const web = express.Router({ strict: true });
  if (existsSync(join(OLD, 'index.html'))) {
    web.get('/v2', (_req, res) => res.redirect(302, '/v2/'));
    web.use('/v2/', versionTwo());
  }
  if (!existsSync(join(WEB, 'index.html'))) return web;

  const page = join(WEB, 'index.html');
  web.use(policy());
  // Emails and link previews show the logo from other addresses
  web.use('/brand', helmet.crossOriginResourcePolicy({ policy: 'cross-origin' }));
  // The screens of the workspace are files of their own, and they are for members too
  web.use('/assets/app', membersOnly, (_req, res, next) => {
    res.set('Cache-Control', 'private, max-age=31536000, immutable');
    next();
  });
  web.use(
    express.static(WEB, {
      index: false,
      setHeaders(res, file) {
        if (res.get('Cache-Control')?.startsWith('private')) return;
        const named = dirname(file).endsWith('assets');
        res.set('Cache-Control', named ? 'public, max-age=31536000, immutable' : 'public, max-age=3600');
      },
      cacheControl: false,
    }),
  );
  const send: RequestHandler = (_req, res) => void res.set('Cache-Control', 'no-cache').sendFile(page);
  web.get(['/app', '/app/{*rest}', '/welcome'], membersOnly, send);
  web.get('/{*rest}', (req, res, next) => (/\.\w+$/.test(req.path) ? next() : send(req, res, next)));
  return web;
}

import express, { type ErrorRequestHandler } from 'express';
import type { Db } from './db.js';
import { HttpError } from './http.js';
import { accountRoutes } from './routes/account.js';
import { adminRoutes } from './routes/admin.js';
import { householdRoutes } from './routes/household.js';

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]']);

function originHost(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}

export function createApp(db: Db, clientDir: string) {
  const app = express();
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    // Refuse other host names, so a website cannot reach this server by pointing its domain at 127.0.0.1.
    if (!LOCAL_HOSTNAMES.has(req.hostname)) throw new HttpError(403, 'This app only answers on localhost.');
    // Refuse changes sent by a page from any other origin, including other apps on this computer.
    const { origin, host } = req.headers;
    if (req.method !== 'GET' && req.method !== 'HEAD' && origin && originHost(origin) !== host) {
      throw new HttpError(403, 'That request came from somewhere else.');
    }
    res.set({
      'Content-Security-Policy':
        "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    });
    next();
  });

  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', express.json({ limit: '20kb' }));
  app.use('/api', accountRoutes(db), householdRoutes(db), adminRoutes(db));
  app.use('/api', () => {
    throw new HttpError(404, 'Not found.');
  });

  app.use(express.static(clientDir));
  // Every other address is a page inside the React app.
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    res.sendFile('index.html', { root: clientDir });
  });

  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    const status = error instanceof HttpError ? error.status : ((error as { status?: number }).status ?? 500);
    if (status >= 500) console.error(error);
    const message =
      error instanceof HttpError
        ? error.message
        : status >= 500
          ? 'Something went wrong on the server. Try again.'
          : 'That request could not be read.';
    res.status(status).json({ error: message });
  };
  app.use(onError);

  return app;
}

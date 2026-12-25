import type { RequestHandler } from 'express';
import { env } from '../config/environment';
import { Failure } from '../utils/failure';

const HOME = new URL(env.CLIENT_URL).origin;
const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);
export const isSafe = (method: string): boolean => SAFE.has(method);

/** Changes may only be asked for by our own pages. Browsers always say where a request came from. */
export const sameOrigin: RequestHandler = (req, _res, next) => {
  if (isSafe(req.method)) return next();
  const origin = req.get('origin');
  const site = req.get('sec-fetch-site');
  if ((origin && origin !== HOME) || (site && site !== 'same-origin'))
    throw new Failure(403, 'BAD_ORIGIN', 'This request came from another site.');
  next();
};

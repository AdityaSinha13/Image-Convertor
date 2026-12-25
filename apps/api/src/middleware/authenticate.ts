import type { Request, RequestHandler, Response } from 'express';
import { cookieAge, readSession, type Opened } from '../services/session.service';
import { dropCookie, readCookie, SESSION_COOKIE, setCookie } from '../utils/cookies';
import { Failure } from '../utils/failure';
import { csrfFor, sameText } from '../utils/tokens';
import { visitorOf } from '../utils/visitor';
import { isSafe } from './sameOrigin';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Locals {
      /** Who is asking. Set by `authenticate`, and the only source of ownership anywhere in the server. */
      auth: Opened;
    }
  }
}

/** Looks up the session of a request, and hands the browser its new cookie when the session was renewed. */
export async function whoIs(req: Request, res: Response): Promise<Opened | null> {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token) return null;
  const opened = await readSession(token, visitorOf(req));
  if (!opened) dropCookie(res, SESSION_COOKIE);
  else if (opened.token) setCookie(res, SESSION_COOKIE, opened.token, cookieAge(opened.session));
  return opened;
}

export const authenticate: RequestHandler = async (req, res, next) => {
  const opened = await whoIs(req, res);
  if (!opened) throw new Failure(401, 'NOT_SIGNED_IN', 'Sign in to continue.');
  if (!isSafe(req.method) && !sameText(req.get('x-csrf-token') ?? '', csrfFor(opened.session.id as string)))
    throw new Failure(403, 'BAD_CSRF', 'This page is out of date. Reload it and try again.');
  res.locals.auth = opened;
  next();
};

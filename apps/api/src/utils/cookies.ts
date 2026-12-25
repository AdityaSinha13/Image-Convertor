import type { CookieOptions, Request, Response } from 'express';
import { production } from '../config/environment';

/* The __Host- prefix makes browsers refuse the cookie unless it is secure and belongs to this exact site */
const name = (n: string) => (production ? `__Host-${n}` : n);
export const SESSION_COOKIE = name('pv_session');
export const TICKET_COOKIE = name('pv_verify');

const base: CookieOptions = { httpOnly: true, secure: production, sameSite: 'lax', path: '/' };

export function readCookie(req: Request, cookie: string): string | undefined {
  for (const part of req.headers.cookie?.split(';') ?? []) {
    const at = part.indexOf('=');
    if (part.slice(0, at).trim() !== cookie) continue;
    const value = part.slice(at + 1).trim();
    return /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined;
  }
}
/** Without an age the browser forgets it when it closes. */
export const setCookie = (res: Response, cookie: string, value: string, maxAge?: number): void =>
  void res.cookie(cookie, value, { ...base, maxAge });
export const dropCookie = (res: Response, cookie: string): void => void res.clearCookie(cookie, base);

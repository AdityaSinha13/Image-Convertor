import {
  ChangePasswordInput,
  ForgotInput,
  LoginInput,
  RegisterInput,
  ResetCheckInput,
  ResetInput,
  VerifyInput,
} from '@pixelvolt/shared';
import type { Request, RequestHandler, Response } from 'express';
import { whoIs } from '../middleware/authenticate';
import { count, emailKey, forgive, giveBack, ipKey } from '../middleware/rateLimit';
import { settingsOf, viewUser, type UserDoc } from '../models/User';
import * as auth from '../services/auth.service';
import { closeAll, closeByToken, cookieAge, openSession, type Opened } from '../services/session.service';
import { dropCookie, readCookie, SESSION_COOKIE, setCookie, TICKET_COOKIE } from '../utils/cookies';
import { csrfFor } from '../utils/tokens';
import { visitorOf } from '../utils/visitor';
import { body } from '../validators/auth.validation';

const signedIn = ({ user, session }: Opened) => ({
  user: viewUser(user),
  settings: settingsOf(user),
  csrf: csrfFor(session.id as string),
});

/** Always a new session with a new token, never one that existed before the person signed in. */
async function enter(req: Request, res: Response, user: UserDoc, remember: boolean): Promise<void> {
  const old = readCookie(req, SESSION_COOKIE);
  if (old) await closeByToken(old);
  const opened = await openSession(user, remember, visitorOf(req));
  setCookie(res, SESSION_COOKIE, opened.token, cookieAge(opened.session));
  dropCookie(res, TICKET_COOKIE);
  res.json(signedIn(opened));
}

const TICKET_AGE = auth.RULES.ticketLife;

export const register: RequestHandler = async (req, res) => {
  const input = body(RegisterInput, req);
  await count('registerIp', ipKey(req));
  await count('sendEmail', emailKey(input.email));
  const user = await auth.register(input);
  const { ticket, view, sent } = await auth.startVerification(user);
  setCookie(res, TICKET_COOKIE, ticket, TICKET_AGE);
  res.status(201).json({ pending: view, sent });
};

export const login: RequestHandler = async (req, res) => {
  const { email, password, remember } = body(LoginInput, req);
  const pair = `${ipKey(req)}:${emailKey(email)}`;
  await count('loginPair', pair);
  await count('loginIp', ipKey(req));
  await count('loginEmail', emailKey(email));
  const result = await auth.login(email, password);
  // Only wrong passwords should use up tries
  await Promise.all([
    forgive('loginPair', pair),
    giveBack('loginIp', ipKey(req)),
    giveBack('loginEmail', emailKey(email)),
  ]);
  if (result.kind === 'in') return enter(req, res, result.user, remember);
  await count('sendEmail', emailKey(email));
  const { ticket, view, sent } = await auth.startVerification(result.user);
  setCookie(res, TICKET_COOKIE, ticket, TICKET_AGE);
  res.status(403).json({
    error: { code: 'EMAIL_UNVERIFIED', message: 'Confirm your email address first. We sent you a code.' },
    pending: view,
    sent,
  });
};

/** Who is this? Answers 200 for visitors too, because not being signed in is not an error. */
export const session: RequestHandler = async (req, res) => {
  const opened = await whoIs(req, res);
  if (opened) return void res.json(signedIn(opened));
  const pending = await auth.readPending(readCookie(req, TICKET_COOKIE));
  res.json({ user: null, pending: pending?.view ?? null });
};

export const verifyEmail: RequestHandler = async (req, res) => {
  const { code } = body(VerifyInput, req);
  await count('codeIp', ipKey(req));
  const user = await auth.verifyEmail(readCookie(req, TICKET_COOKIE), code);
  await enter(req, res, user, false);
};

export const resendCode: RequestHandler = async (req, res) => {
  const ticket = readCookie(req, TICKET_COOKIE);
  await count('sendIp', ipKey(req));
  const pending = await auth.readPending(ticket);
  // Being told to wait a minute does not use up one of the day's letters
  if (pending && !pending.view.resendIn) await count('sendEmail', emailKey(pending.user.email));
  const { view, sent } = await auth.resendCode(ticket);
  res.json({ pending: view, sent });
};

export const forgotPassword: RequestHandler = async (req, res) => {
  const { email } = body(ForgotInput, req);
  await count('resetIp', ipKey(req));
  await count('resetEmail', emailKey(email));
  // Not waited for: the time it takes would tell whether the address has an account
  auth.requestReset(email).catch((e: unknown) => console.error('A password reset could not be prepared:', e));
  res.status(202).json({ message: 'If that address has an account, a link is on its way.' });
};

export const checkReset: RequestHandler = async (req, res) => {
  const { token } = body(ResetCheckInput, req);
  await count('resetIp', ipKey(req));
  await auth.checkReset(token);
  res.json({ valid: true });
};

export const resetPassword: RequestHandler = async (req, res) => {
  const { token, password } = body(ResetInput, req);
  await count('resetIp', ipKey(req));
  await auth.resetPassword(token, password, visitorOf(req).device);
  dropCookie(res, SESSION_COOKIE);
  res.json({ message: 'Your password was changed. Sign in with the new one.' });
};

export const changePassword: RequestHandler = async (req, res) => {
  const { user, session: s } = res.locals.auth;
  const input = body(ChangePasswordInput, req);
  await count('password', user.id as string);
  await auth.changePassword(user._id, s._id, input.currentPassword, input.password, visitorOf(req).device);
  await forgive('password', user.id as string);
  res.json({ message: 'Your password was changed. Other devices were signed out.' });
};

export const logout: RequestHandler = async (_req, res) => {
  await res.locals.auth.session.deleteOne();
  dropCookie(res, SESSION_COOKIE);
  res.status(204).end();
};

export const logoutAll: RequestHandler = async (_req, res) => {
  await closeAll(res.locals.auth.user._id);
  dropCookie(res, SESSION_COOKIE);
  res.status(204).end();
};

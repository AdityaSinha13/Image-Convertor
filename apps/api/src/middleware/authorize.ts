import type { Role } from '@pixelvolt/shared';
import type { RequestHandler } from 'express';
import { Failure } from '../utils/failure';

/** Goes after `authenticate`. The role comes from the database on every request, so taking it away works at once. */
export const authorize =
  (...roles: Role[]): RequestHandler =>
  (_req, res, next) => {
    if (!roles.includes(res.locals.auth.user.role)) throw new Failure(403, 'NOT_ALLOWED', 'You may not open this.');
    next();
  };

import type { ApiFailure } from '@pixelvolt/shared';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { Failure } from '../utils/failure';

export const noSuchRoute: RequestHandler = () => {
  throw new Failure(404, 'NOT_FOUND', 'There is nothing at this address.');
};

export const answerErrors: ErrorRequestHandler = (e: unknown, req, res, next) => {
  if (res.headersSent) return next(e);
  let status = 500;
  let error: ApiFailure['error'] = { code: 'SERVER_ERROR', message: 'Something went wrong on our side. Try again.' };
  if (e instanceof Failure) {
    status = e.status;
    error = { code: e.code, message: e.message, ...e.more };
  } else if (e instanceof ZodError) {
    status = 400;
    const fields: Record<string, string> = {};
    for (const i of e.issues) fields[i.path.join('.') || 'form'] ??= i.message;
    error = { code: 'INVALID_INPUT', message: 'Some fields need another look.', fields };
  } else if (e && typeof e === 'object' && 'type' in e && 'status' in e) {
    // Express itself: the body was too large or not JSON
    const large = e.type === 'entity.too.large';
    status = large ? 413 : 400;
    error = large
      ? { code: 'TOO_LARGE', message: 'That is too large.' }
      : { code: 'INVALID_INPUT', message: 'That request could not be read.' };
  } else console.error(`${req.method} ${req.path} failed:`, e);
  if (error.retryAfter) res.set('Retry-After', String(error.retryAfter));
  res.status(status).json({ error } satisfies ApiFailure);
};

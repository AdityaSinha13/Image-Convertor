import type { ApiFailure, ErrorCode } from '@pixelvolt/shared';

/** An answer of "no" that the person may see. Anything else that is thrown becomes a plain 500. */
export class Failure extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly more: Omit<ApiFailure['error'], 'code' | 'message'> = {},
  ) {
    super(message);
  }
}

export const notFound = (what = 'That'): Failure => new Failure(404, 'NOT_FOUND', `${what} was not found.`);

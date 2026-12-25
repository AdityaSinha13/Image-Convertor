import type { ApiFailure, ErrorCode } from '@pixelvolt/shared';

/** The server said no, or could not be reached. The message can be shown as it is. */
export class ApiError extends Error {
  constructor(
    readonly code: ErrorCode | 'OFFLINE',
    message: string,
    readonly fields: Record<string, string> = {},
    readonly retryAfter = 0,
    /** The whole answer, for the few cases that carry more. */
    readonly answer: unknown = null,
  ) {
    super(message);
  }
}
export const isApiError = (e: unknown, ...codes: ApiError['code'][]): e is ApiError =>
  e instanceof ApiError && (!codes.length || codes.includes(e.code));

let csrf = '';
let onSignedOut = () => {};
/** The security token lives only in memory. The cookie that signs the person in cannot be read by any script. */
export const setCsrf = (token: string): void => {
  csrf = token;
};
export const whenSignedOut = (f: () => void): void => {
  onSignedOut = f;
};

async function call<T>(method: string, path: string, data?: unknown): Promise<T> {
  let answer: Response;
  const raw = data instanceof Blob;
  try {
    answer = await fetch(`/api/v1${path}`, {
      method,
      credentials: 'same-origin',
      headers: {
        ...(csrf && method !== 'GET' && { 'x-csrf-token': csrf }),
        ...(data !== undefined && !raw && { 'content-type': 'application/json' }),
      },
      body: data === undefined ? undefined : raw ? data : JSON.stringify(data),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new ApiError('OFFLINE', 'PixelVolt could not be reached. Check your connection, then try again.');
  }
  if (answer.status === 204) return undefined as T;
  const body = (await answer.json().catch(() => null)) as (T & Partial<ApiFailure>) | null;
  if (answer.ok && body) return body;
  const e = body?.error;
  // An answer that is not ours comes from something in between, such as a server that is still starting
  if (!e) throw new ApiError('OFFLINE', 'PixelVolt is not answering right now. Try again in a minute.');
  if (e.code === 'NOT_SIGNED_IN') onSignedOut();
  throw new ApiError(e.code, e.message, e.fields, e.retryAfter, body);
}

export const api = {
  get: <T>(path: string) => call<T>('GET', path),
  post: <T = void>(path: string, data: unknown = {}) => call<T>('POST', path, data),
  put: <T>(path: string, data: unknown) => call<T>('PUT', path, data),
  patch: <T>(path: string, data: unknown) => call<T>('PATCH', path, data),
  delete: <T = void>(path: string) => call<T>('DELETE', path),
};

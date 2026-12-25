/* The rules themselves are in packages/shared, because the forms in the browser use the same ones. */
import type { Request } from 'express';
import type { z } from 'zod';

/** Reads and checks a body. Throws a ZodError, which becomes a 400 with a message for each field. */
export const body = <S extends z.ZodType>(schema: S, req: Request): z.output<S> => schema.parse(req.body ?? {});

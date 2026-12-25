import { hash, verify } from '@node-rs/argon2';

/* Argon2id with 19 MB of memory and two passes, the first choice in the OWASP password storage guide */
const COST = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export const hashPassword = (password: string): Promise<string> => hash(password.normalize('NFKC'), COST);

let decoy: Promise<string> | undefined;
/** Checks a password. Without an account it does the same work, so the time taken does not tell whether one exists. */
export async function checkPassword(password: string, stored: string | undefined): Promise<boolean> {
  decoy ??= hashPassword('no account has this password');
  const good = await verify(stored ?? (await decoy), password.normalize('NFKC'));
  return good && !!stored;
}

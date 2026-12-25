import { send, type Letter } from '../config/email';
import { passwordChangedLetter, resetLetter, verificationLetter } from '../emails/letters';

/** True when the mail server took the letter. The reason for a failure goes to the log, never the letter itself. */
async function deliver(to: string, content: Omit<Letter, 'to'>): Promise<boolean> {
  try {
    await send({ to, ...content });
    return true;
  } catch (e) {
    console.error(`Email "${content.subject}" was not sent:`, e instanceof Error ? e.message : 'unknown reason');
    return false;
  }
}

interface Person {
  email: string;
  fullName: string;
}
export const sendCode = (to: Person, code: string, minutes: number): Promise<boolean> =>
  deliver(to.email, verificationLetter(to.fullName, code, minutes));
export const sendResetLink = (to: Person, token: string, minutes: number): Promise<boolean> =>
  deliver(to.email, resetLetter(to.fullName, token, minutes));
export const sendPasswordChanged = (to: Person, device: string): Promise<boolean> =>
  deliver(to.email, passwordChangedLetter(to.fullName, device, new Date()));

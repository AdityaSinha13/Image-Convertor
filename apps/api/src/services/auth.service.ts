import { TERMS_VERSION, passwordStrength, normalizeEmail, type PendingView } from '@pixelvolt/shared';
import { trusted, type Types } from 'mongoose';
import { PasswordResetModel } from '../models/PasswordReset';
import { UserModel, type UserDoc } from '../models/User';
import { VerificationModel, type VerificationDoc } from '../models/VerificationToken';
import { Failure } from '../utils/failure';
import { checkPassword, hashPassword } from '../utils/password';
import { hashCode, hashToken, newCode, newToken, sameText } from '../utils/tokens';
import { sendCode, sendPasswordChanged, sendResetLink } from './email.service';
import { closeAll } from './session.service';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const DAY = 24 * 60 * MINUTE;
export const RULES = {
  codeLife: 10 * MINUTE,
  codeTries: 5,
  resendWait: 60 * SECOND,
  ticketLife: DAY,
  resetLife: 15 * MINUTE,
  /** An account whose address is never confirmed is removed after this. */
  waitingLife: 7 * DAY,
} as const;

const hideEmail = (email: string): string => {
  const [name, host] = email.split('@');
  return `${name[0]}${'•'.repeat(Math.min(6, Math.max(2, name.length - 1)))}@${host}`;
};
const secondsUntil = (d: Date | null | undefined): number =>
  d ? Math.max(0, Math.ceil((d.getTime() - Date.now()) / SECOND)) : 0;

/* ---------- Creating an account ---------- */

interface Registration {
  fullName: string;
  email: string;
  password: string;
}

const taken = () =>
  new Failure(409, 'EMAIL_TAKEN', 'There is already an account with this email address.', {
    fields: { email: 'There is already an account with this email address. Sign in, or reset your password.' },
  });

export async function register({ fullName, email, password }: Registration): Promise<UserDoc> {
  const normalizedEmail = normalizeEmail(email);
  const fresh = () => ({
    fullName,
    email,
    passwordHash: '',
    passwordChangedAt: new Date(),
    terms: { version: TERMS_VERSION, acceptedAt: new Date() },
    removeAt: new Date(Date.now() + RULES.waitingLife),
  });
  const found = await UserModel.findOne({ normalizedEmail });
  if (found && found.accountStatus !== 'pending_verification') throw taken();
  const passwordHash = await hashPassword(password);
  if (found) {
    /* Nobody has proved that they own this address yet, so the latest registration counts. Its code goes to a new
       ticket, and whatever was waiting before stops working. That way nobody can prepare an account for a stranger. */
    await VerificationModel.deleteOne({ userId: found._id });
    const again = await UserModel.findOneAndUpdate(
      { _id: found._id, accountStatus: 'pending_verification' },
      { ...fresh(), passwordHash },
      { returnDocument: 'after' },
    );
    if (!again) throw taken();
    return again;
  }
  try {
    return await UserModel.create({ ...fresh(), normalizedEmail, passwordHash });
  } catch (e) {
    // Two registrations at the same moment. The index lets one through.
    if ((e as { code?: number }).code === 11000) throw taken();
    throw e;
  }
}

/* ---------- Confirming the address ---------- */

export interface Pending {
  view: PendingView;
  sent: boolean;
}
const viewPending = (user: UserDoc, v: VerificationDoc): PendingView => ({
  email: hideEmail(user.email),
  resendIn: v.sentAt ? secondsUntil(new Date(v.sentAt.getTime() + RULES.resendWait)) : 0,
  expiresIn: v.codeHash && v.attempts < RULES.codeTries ? secondsUntil(v.codeExpiresAt) : 0,
});

/** Makes a new code, forgets the old one and sends the letter. The code exists only in that letter. */
async function issueCode(user: UserDoc, v: VerificationDoc): Promise<Pending> {
  const code = newCode();
  const now = Date.now();
  // Claims the turn first, so two requests at once cannot send two letters
  const claimed = await VerificationModel.findOneAndUpdate(
    {
      _id: v._id,
      $or: [{ sentAt: null }, { sentAt: trusted({ $lte: new Date(now - RULES.resendWait) }) }],
    },
    {
      codeHash: hashCode(user.id as string, code),
      codeExpiresAt: new Date(now + RULES.codeLife),
      attempts: 0,
      sentAt: new Date(now),
    },
    { returnDocument: 'after' },
  );
  if (!claimed) {
    const wait = viewPending(user, v).resendIn || 1;
    throw new Failure(429, 'RESEND_WAIT', `Wait ${wait} seconds before asking for another code.`, { retryAfter: wait });
  }
  const sent = await sendCode(user, code, RULES.codeLife / MINUTE);
  if (!sent) {
    // Nothing arrived, so the person may try again at once
    await VerificationModel.updateOne({ _id: claimed._id }, { sentAt: null, codeHash: null, codeExpiresAt: null });
    claimed.set({ sentAt: null, codeHash: null, codeExpiresAt: null });
  }
  return { view: viewPending(user, claimed), sent };
}

/** Gives this browser the right to enter the code. `ticket` goes into a cookie that scripts cannot read. */
export async function startVerification(user: UserDoc): Promise<Pending & { ticket: string }> {
  const ticket = newToken();
  const v = await VerificationModel.findOneAndUpdate(
    { userId: user._id },
    { ticketHash: hashToken(ticket), expiresAt: new Date(Date.now() + RULES.ticketLife) },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );
  const recent = v.sentAt && v.sentAt.getTime() > Date.now() - RULES.resendWait;
  // Signing in twice within a minute keeps the code that is already on its way
  if (recent) return { ticket, view: viewPending(user, v), sent: true };
  return { ticket, ...(await issueCode(user, v)) };
}

const noTicket = () =>
  new Failure(
    410,
    'NO_VERIFICATION',
    'This verification has ended. Sign in with your email and password to get a new code.',
  );

async function findPending(ticket: string | undefined) {
  if (!ticket) throw noTicket();
  const v = await VerificationModel.findOne({
    ticketHash: hashToken(ticket),
    expiresAt: trusted({ $gt: new Date() }),
  });
  const user = v && (await UserModel.findOne({ _id: v.userId, accountStatus: 'pending_verification' }));
  if (!v || !user) throw noTicket();
  return { v, user };
}

export async function readPending(ticket: string | undefined): Promise<{ user: UserDoc; view: PendingView } | null> {
  try {
    const { v, user } = await findPending(ticket);
    return { user, view: viewPending(user, v) };
  } catch (e) {
    if (e instanceof Failure) return null;
    throw e;
  }
}

export async function resendCode(ticket: string | undefined): Promise<Pending> {
  const { v, user } = await findPending(ticket);
  return issueCode(user, v);
}

export async function verifyEmail(ticket: string | undefined, code: string): Promise<UserDoc> {
  const { v, user } = await findPending(ticket);
  if (!v.codeHash || !v.codeExpiresAt || v.codeExpiresAt.getTime() <= Date.now())
    throw new Failure(410, 'CODE_EXPIRED', 'This code has expired. Ask for a new one.');
  // Every guess is counted before it is compared, so guessing in parallel gains nothing
  const counted = await VerificationModel.findOneAndUpdate(
    { _id: v._id, codeHash: v.codeHash, attempts: trusted({ $lt: RULES.codeTries }) },
    { $inc: { attempts: 1 } },
    { returnDocument: 'after' },
  );
  const locked = () => new Failure(423, 'CODE_LOCKED', 'Too many wrong codes. Ask for a new one.');
  if (!counted) throw locked();
  if (!sameText(hashCode(user.id as string, code), v.codeHash)) {
    const left = RULES.codeTries - counted.attempts;
    if (!left) throw locked();
    throw new Failure(400, 'CODE_WRONG', `That code is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.`, {
      left,
    });
  }
  // Deleting it is what uses it up. Of two requests with the right code, one wins.
  const used = await VerificationModel.deleteOne({ _id: v._id, codeHash: v.codeHash });
  const active =
    used.deletedCount === 1 &&
    (await UserModel.findOneAndUpdate(
      { _id: user._id, accountStatus: 'pending_verification' },
      { emailVerified: true, accountStatus: 'active', removeAt: null, lastLoginAt: new Date() },
      { returnDocument: 'after' },
    ));
  if (!active) throw noTicket();
  return active;
}

/* ---------- Signing in ---------- */

export type LoginResult = { kind: 'in'; user: UserDoc } | { kind: 'unverified'; user: UserDoc };

export async function login(email: string, password: string): Promise<LoginResult> {
  const user = await UserModel.findOne({ normalizedEmail: normalizeEmail(email) }).select('+passwordHash');
  const good = await checkPassword(password, user?.passwordHash);
  // One answer for a wrong password, an unknown address and a deleted account
  if (!user || !good || user.accountStatus === 'deleted')
    throw new Failure(401, 'WRONG_CREDENTIALS', 'That email and password do not match.');
  // From here on the person has proved that the account is theirs, so the real reason can be given
  if (user.accountStatus === 'suspended')
    throw new Failure(
      403,
      'ACCOUNT_SUSPENDED',
      'This account is suspended. Contact support if you think this is a mistake.',
    );
  if (!user.emailVerified || user.accountStatus === 'pending_verification') return { kind: 'unverified', user };
  user.lastLoginAt = new Date();
  await UserModel.updateOne({ _id: user._id }, { lastLoginAt: user.lastLoginAt });
  return { kind: 'in', user };
}

/* ---------- Forgotten and changed passwords ---------- */

/** Never says whether the address has an account, and takes the same path in the log. */
export async function requestReset(email: string): Promise<void> {
  const user = await UserModel.findOne({ normalizedEmail: normalizeEmail(email), accountStatus: 'active' });
  if (!user) return;
  const token = newToken();
  await PasswordResetModel.findOneAndUpdate(
    { userId: user._id },
    { tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RULES.resetLife) },
    { upsert: true },
  );
  await sendResetLink(user, token, RULES.resetLife / MINUTE);
}

const badLink = () =>
  new Failure(410, 'RESET_INVALID', 'This link has expired or was already used. Ask for a new one.');
const liveReset = (token: string) => ({ tokenHash: hashToken(token), expiresAt: trusted({ $gt: new Date() }) });

export async function checkReset(token: string): Promise<void> {
  if (!(await PasswordResetModel.exists(liveReset(token)))) throw badLink();
}

/** The rules the browser cannot check alone, because it does not know the account. */
function mustBeStrong(password: string, user: UserDoc): void {
  const s = passwordStrength(password, [user.fullName, user.email.split('@')[0]]);
  if (!s.ok) throw new Failure(400, 'INVALID_INPUT', s.tip, { fields: { password: s.tip } });
}

export async function resetPassword(token: string, password: string, device: string): Promise<void> {
  const reset = await PasswordResetModel.findOne(liveReset(token));
  const user = reset && (await UserModel.findOne({ _id: reset.userId, accountStatus: 'active' }));
  if (!reset || !user) throw badLink();
  mustBeStrong(password, user);
  const passwordHash = await hashPassword(password);
  if ((await PasswordResetModel.deleteOne({ _id: reset._id, tokenHash: reset.tokenHash })).deletedCount !== 1)
    throw badLink();
  await UserModel.updateOne({ _id: user._id }, { passwordHash, passwordChangedAt: new Date() });
  await closeAll(user._id);
  void sendPasswordChanged(user, device);
}

export async function changePassword(
  userId: Types.ObjectId,
  keep: Types.ObjectId,
  now: string,
  next: string,
  device: string,
): Promise<void> {
  const user = await UserModel.findById(userId).select('+passwordHash');
  if (!user || !(await checkPassword(now, user.passwordHash)))
    throw new Failure(400, 'INVALID_INPUT', 'Your current password is not right.', {
      fields: { currentPassword: 'That is not your current password.' },
    });
  mustBeStrong(next, user);
  await UserModel.updateOne({ _id: userId }, { passwordHash: await hashPassword(next), passwordChangedAt: new Date() });
  await PasswordResetModel.deleteOne({ userId });
  await closeAll(userId, keep);
  void sendPasswordChanged(user, device);
}

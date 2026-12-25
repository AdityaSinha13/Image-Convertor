import { trusted, type Types } from 'mongoose';
import { SessionModel, viewSession, type SessionDoc } from '../models/Session';
import { UserModel, type UserDoc } from '../models/User';
import { hashToken, newToken } from '../utils/tokens';
import type { Visitor } from '../utils/visitor';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/* idle: how long an unused session lasts. longest: when to sign in again no matter what. renew: age at which the token
   is replaced by a new one. */
export const LIFE = {
  remembered: { idle: 30 * DAY, longest: 90 * DAY, renew: DAY },
  normal: { idle: 12 * HOUR, longest: 7 * DAY, renew: HOUR },
} as const;
const GRACE = MINUTE;
const lifeOf = (s: { remember: boolean }) => (s.remember ? LIFE.remembered : LIFE.normal);

export interface Opened {
  session: SessionDoc;
  user: UserDoc;
  /** Set when the browser has to be given a new cookie. */
  token?: string;
}
/** How long the browser should keep the cookie. Undefined means until it closes. */
export const cookieAge = (s: SessionDoc): number | undefined =>
  s.remember ? s.expiresAt.getTime() - Date.now() : undefined;

export async function openSession(user: UserDoc, remember: boolean, visitor: Visitor): Promise<Required<Opened>> {
  const token = newToken();
  const now = new Date();
  const session = await SessionModel.create({
    userId: user._id,
    tokenHash: hashToken(token),
    remember,
    ...visitor,
    renewedAt: now,
    lastSeenAt: now,
    expiresAt: new Date(now.getTime() + lifeOf({ remember }).idle),
  });
  return { session, user, token };
}

/** Finds who a cookie belongs to. Null for a cookie that is unknown, too old or signed out, or an account that may not come in. */
export async function readSession(token: string, visitor: Visitor): Promise<Opened | null> {
  const now = new Date();
  const h = hashToken(token);
  const session = await SessionModel.findOne({
    $or: [{ tokenHash: h }, { previousHash: h, previousUntil: trusted({ $gt: now }) }],
    expiresAt: trusted({ $gt: now }),
  });
  if (!session) return null;
  const user = await UserModel.findById(session.userId);
  if (!user || user.accountStatus !== 'active' || !user.emailVerified) {
    await session.deleteOne();
    return null;
  }
  const life = lifeOf(session);
  const end = session.createdAt.getTime() + life.longest;
  const expiresAt = new Date(Math.min(now.getTime() + life.idle, end));

  if (session.tokenHash === h && now.getTime() - session.renewedAt.getTime() > life.renew) {
    const next = newToken();
    // Of several requests at once, only the first one renews
    const renewed = await SessionModel.findOneAndUpdate(
      { _id: session._id, tokenHash: h },
      {
        tokenHash: hashToken(next),
        previousHash: h,
        previousUntil: new Date(now.getTime() + GRACE),
        renewedAt: now,
        lastSeenAt: now,
        expiresAt,
        ...visitor,
      },
      { returnDocument: 'after' },
    );
    if (renewed) return { session: renewed, user, token: next };
  } else if (now.getTime() - session.lastSeenAt.getTime() > 5 * MINUTE) {
    session.set({ lastSeenAt: now, expiresAt, network: visitor.network });
    await SessionModel.updateOne({ _id: session._id }, { lastSeenAt: now, expiresAt, network: visitor.network });
  }
  return { session, user };
}

export const closeByToken = async (token: string): Promise<void> =>
  void (await SessionModel.deleteOne({ tokenHash: hashToken(token) }));

/** Always asks for the owner too, so an id from someone else finds nothing. */
export const closeOwn = async (userId: Types.ObjectId, id: string): Promise<boolean> =>
  (await SessionModel.deleteOne({ _id: id, userId })).deletedCount === 1;

export const closeAll = async (userId: Types.ObjectId, except?: Types.ObjectId): Promise<number> =>
  (await SessionModel.deleteMany(except ? { userId, _id: trusted({ $ne: except }) } : { userId })).deletedCount;

export const listOwn = async (userId: Types.ObjectId, currentId: string) =>
  (await SessionModel.find({ userId }).sort({ lastSeenAt: -1 }).limit(100))
    .map((s) => viewSession(s, currentId))
    .sort((a, b) => Number(b.current) - Number(a.current));

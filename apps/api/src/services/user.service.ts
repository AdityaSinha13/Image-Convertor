import { SettingsSchema, type AccountSettings, type Interest } from '@pixelvolt/shared';
import type { Types } from 'mongoose';
import { AvatarModel } from '../models/Avatar';
import { UserModel, settingsOf, type UserDoc } from '../models/User';
import { Failure } from '../utils/failure';
import { readPicture } from '../utils/picture';
import { newToken } from '../utils/tokens';

/* Every function takes the id of the signed-in person from the session. None of them takes an id from a request. */

const change = async (userId: Types.ObjectId, to: object): Promise<UserDoc> =>
  (await UserModel.findByIdAndUpdate(userId, { $set: to }, { returnDocument: 'after' }))!;

export const rename = (userId: Types.ObjectId, fullName: string) => change(userId, { fullName });
export const setInterests = (userId: Types.ObjectId, interests: Interest[]) =>
  change(userId, { 'preferences.interests': [...new Set(interests)] });
export const finishOnboarding = (userId: Types.ObjectId, interests: Interest[]) =>
  change(userId, { 'preferences.interests': [...new Set(interests)], onboardedAt: new Date() });

export async function saveSettings(user: UserDoc, changes: Partial<AccountSettings>): Promise<AccountSettings> {
  const has = settingsOf(user);
  if (has) {
    // Field by field, so a change on one device does not take back a change on another
    const set = Object.fromEntries(Object.entries(changes).map(([k, v]) => [`preferences.settings.${k}`, v]));
    if (!Object.keys(set).length) return has;
    return settingsOf(await change(user._id, set))!;
  }
  // The first time, everything has to be there
  const all = SettingsSchema.safeParse(changes);
  if (!all.success) throw new Failure(409, 'CONFLICT', 'Send the complete settings the first time.');
  return settingsOf(await change(user._id, { 'preferences.settings': all.data }))!;
}

export async function setAvatar(userId: Types.ObjectId, data: Buffer): Promise<UserDoc> {
  const type = readPicture(data);
  await AvatarModel.findOneAndUpdate({ userId }, { type, data }, { upsert: true });
  return change(userId, { avatar: newToken().slice(0, 10) });
}
export async function removeAvatar(userId: Types.ObjectId): Promise<UserDoc> {
  await AvatarModel.deleteOne({ userId });
  return change(userId, { avatar: null });
}
export const readAvatar = (userId: Types.ObjectId) => AvatarModel.findOne({ userId });

import { OnboardingInput, ProfileInput, SettingsInput } from '@pixelvolt/shared';
import type { RequestHandler } from 'express';
import { isValidObjectId } from 'mongoose';
import { viewUser } from '../models/User';
import { closeAll, closeOwn, listOwn } from '../services/session.service';
import * as users from '../services/user.service';
import { notFound } from '../utils/failure';
import { body } from '../validators/auth.validation';

/* The owner is always `res.locals.auth.user`. Nothing here reads an owner from the address or the body. */

export const updateProfile: RequestHandler = async (req, res) => {
  const { fullName } = body(ProfileInput, req);
  res.json({ user: viewUser(await users.rename(res.locals.auth.user._id, fullName)) });
};
export const updateInterests: RequestHandler = async (req, res) => {
  const { interests } = body(OnboardingInput, req);
  res.json({ user: viewUser(await users.setInterests(res.locals.auth.user._id, interests)) });
};
export const finishOnboarding: RequestHandler = async (req, res) => {
  const { interests } = body(OnboardingInput, req);
  res.json({ user: viewUser(await users.finishOnboarding(res.locals.auth.user._id, interests)) });
};
export const updateSettings: RequestHandler = async (req, res) => {
  res.json({ settings: await users.saveSettings(res.locals.auth.user, body(SettingsInput, req)) });
};

export const readAvatar: RequestHandler = async (_req, res) => {
  const picture = await users.readAvatar(res.locals.auth.user._id);
  if (!picture) throw notFound('A profile picture');
  res.set({
    'Content-Type': picture.type,
    'Cache-Control': 'private, max-age=31536000, immutable',
    // The next person on this browser must not get it from the browser's memory
    Vary: 'Cookie',
    'Content-Security-Policy': "default-src 'none'; sandbox",
  });
  res.send(picture.data);
};
export const writeAvatar: RequestHandler = async (req, res) => {
  const data = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  res.json({ user: viewUser(await users.setAvatar(res.locals.auth.user._id, data)) });
};
export const deleteAvatar: RequestHandler = async (_req, res) => {
  res.json({ user: viewUser(await users.removeAvatar(res.locals.auth.user._id)) });
};

export const listSessions: RequestHandler = async (_req, res) => {
  const { user, session } = res.locals.auth;
  res.json({ sessions: await listOwn(user._id, session.id as string) });
};
export const endSession: RequestHandler = async (req, res) => {
  const id = String(req.params.id);
  // The same answer for a wrong id and for one that belongs to someone else
  if (!isValidObjectId(id) || !(await closeOwn(res.locals.auth.user._id, id))) throw notFound('That session');
  res.status(204).end();
};
export const endOtherSessions: RequestHandler = async (_req, res) => {
  const { user, session } = res.locals.auth;
  res.json({ ended: await closeAll(user._id, session._id) });
};

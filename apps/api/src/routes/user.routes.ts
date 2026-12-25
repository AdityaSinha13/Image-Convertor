import express, { Router } from 'express';
import * as c from '../controllers/user.controller';
import { authenticate } from '../middleware/authenticate';
import { AVATAR_BYTES } from '../utils/picture';

export const userRoutes = Router()
  .use(authenticate)
  .patch('/me', c.updateProfile)
  .put('/me/interests', c.updateInterests)
  .post('/me/onboarding', c.finishOnboarding)
  .patch('/me/settings', c.updateSettings)
  .get('/me/avatar', c.readAvatar)
  .put('/me/avatar', express.raw({ type: () => true, limit: AVATAR_BYTES }), c.writeAvatar)
  .delete('/me/avatar', c.deleteAvatar)
  .get('/me/sessions', c.listSessions)
  .delete('/me/sessions', c.endOtherSessions)
  .delete('/me/sessions/:id', c.endSession);

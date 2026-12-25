import { Router } from 'express';
import * as c from '../controllers/auth.controller';
import { authenticate } from '../middleware/authenticate';

export const authRoutes = Router()
  .post('/register', c.register)
  .post('/login', c.login)
  .get('/session', c.session)
  .post('/verify-email', c.verifyEmail)
  .post('/resend-code', c.resendCode)
  .post('/forgot-password', c.forgotPassword)
  .post('/reset-password/check', c.checkReset)
  .post('/reset-password', c.resetPassword)
  .post('/change-password', authenticate, c.changePassword)
  .post('/logout', authenticate, c.logout)
  .post('/logout-all', authenticate, c.logoutAll);

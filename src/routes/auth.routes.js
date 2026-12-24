import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as auth from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { verifyCookieOrigin } from '../middleware/csrf.middleware.js';
import {
  validateLogin,
  validatePasswordChange,
  validateRegister,
  validateResetPassword,
} from '../validators/auth.validator.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many authentication attempts. Try again shortly.' },
});

router.post('/register', authLimiter, validateRegister, auth.register);
router.post('/login', authLimiter, validateLogin, auth.login);
router.post('/logout', verifyCookieOrigin, auth.logout);
router.post('/refresh-token', verifyCookieOrigin, auth.refreshToken);
router.get('/me', authenticate, auth.getMe);
router.put('/profile', authenticate, auth.updateProfile);
router.put('/change-password', authenticate, validatePasswordChange, auth.changePassword);
router.post('/forgot-password', authLimiter, auth.forgotPassword);
router.post('/reset-password', authLimiter, validateResetPassword, auth.resetPassword);

export default router;

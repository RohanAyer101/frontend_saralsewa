import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { authLimiter, otpLimiter } from '../../middleware/rateLimit.js';
import * as controller from './auth.controller.js';
import {
  registerSchema,
  loginSchema,
  verifyOtpSchema,
  resendOtpSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema
} from './auth.validation.js';

const router = Router();

router.post('/register', authLimiter, validate(registerSchema), controller.register);
router.post('/login', authLimiter, validate(loginSchema), controller.login);
router.post('/verify-otp', otpLimiter, validate(verifyOtpSchema), controller.verifyOtp);
router.post('/resend-otp', otpLimiter, validate(resendOtpSchema), controller.resendOtp);
router.post('/forget-password', authLimiter, validate(forgotPasswordSchema), controller.forgotPassword);
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), controller.forgotPassword);
router.post('/reset-password', otpLimiter, validate(resetPasswordSchema), controller.resetPassword);
router.post('/refresh-token', controller.refreshToken);
router.post('/refresh', controller.refreshToken);
router.post('/logout', controller.logout);
router.get('/current-user', authenticate, controller.currentUser);
router.get('/me', authenticate, controller.currentUser);
router.post('/change-password', authenticate, validate(changePasswordSchema), controller.changePassword);

export default router;

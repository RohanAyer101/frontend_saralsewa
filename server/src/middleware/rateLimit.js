import rateLimit from 'express-rate-limit';
import { isTest } from '../config/env.js';

const skip = () => isTest;

const jsonLimiter = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip,
    handler: (_req, res) => res.status(429).json({ success: false, message, code: 'RATE_LIMITED' })
  });

export const authLimiter = jsonLimiter(15 * 60 * 1000, 20, 'Too many authentication attempts. Please try again later.');
export const otpLimiter = jsonLimiter(15 * 60 * 1000, 15, 'Too many verification attempts. Please try again later.');
export const publicLimiter = jsonLimiter(15 * 60 * 1000, 120, 'Too many requests. Please try again later.');
export const trackingLimiter = jsonLimiter(15 * 60 * 1000, 60, 'Too many tracking requests. Please try again later.');

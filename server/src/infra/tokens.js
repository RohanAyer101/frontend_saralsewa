import crypto from 'node:crypto';
import { env, isProduction } from '../config/env.js';

export const REFRESH_COOKIE = 'saral_refresh';

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateOpaqueToken() {
  return crypto.randomBytes(48).toString('hex');
}

export function refreshExpiryDate() {
  return new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export function refreshCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
    path: '/api/v1/auth',
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000
  };
}

export function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
    path: '/api/v1/auth'
  });
}

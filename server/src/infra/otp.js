import crypto from 'node:crypto';
import { env } from '../config/env.js';

export function generateOtpCode() {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
}

export function hashOtp(email, purpose, code) {
  return crypto
    .createHmac('sha256', env.OTP_SECRET)
    .update(`${email.toLowerCase()}:${purpose}:${code}`)
    .digest('hex');
}

export function safeEqualHex(a, b) {
  const ba = Buffer.from(a, 'hex');
  const bb = Buffer.from(b, 'hex');
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

export function maskEmail(email) {
  const [name, domain] = email.split('@');
  if (!domain) return email;
  const visible = name.slice(0, Math.min(2, name.length));
  return `${visible}${'*'.repeat(Math.max(2, name.length - visible.length))}@${domain}`;
}

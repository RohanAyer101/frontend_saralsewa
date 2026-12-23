import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { SERVER_ROOT } from '../config/paths.js';

// In-memory capture for tests (never used by API responses).
export const mailOutbox = [];

let smtpTransport = null;
if (env.MAIL_TRANSPORT === 'smtp') {
  smtpTransport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT || 587,
    secure: env.SMTP_SECURE === 'true',
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined
  });
}

function logDevMail(mail) {
  const dir = path.join(SERVER_ROOT, 'storage');
  fs.mkdirSync(dir, { recursive: true });
  const entry = {
    at: new Date().toISOString(),
    to: mail.to,
    subject: mail.subject,
    text: mail.text
  };
  fs.appendFileSync(path.join(dir, 'dev-mail.log'), `${JSON.stringify(entry)}\n`, 'utf8');
  // Development visibility only. OTPs are never returned by any API response.
  console.log(`\n[mail:${env.NODE_ENV}] To: ${mail.to}\nSubject: ${mail.subject}\n${mail.text}\n`);
}

export async function sendMail(mail) {
  mailOutbox.push({ ...mail, at: new Date() });
  if (mailOutbox.length > 50) mailOutbox.shift();

  if (env.MAIL_TRANSPORT === 'smtp' && smtpTransport) {
    return smtpTransport.sendMail({ from: env.MAIL_FROM, ...mail });
  }
  logDevMail(mail);
  return { messageId: `dev-${Date.now()}` };
}

export async function sendOtpEmail({ to, fullName, purpose, code }) {
  const purposeLabel = {
    REGISTER: 'verify your Saral Sewa account',
    LOGIN: 'complete your Saral Sewa sign-in',
    RESET_PASSWORD: 'reset your Saral Sewa password'
  }[purpose] || 'verify this action';

  const subject = `Saral Sewa verification code: ${code}`;
  const text = [
    `Namaste ${fullName || 'there'},`,
    '',
    `Use this one-time code to ${purposeLabel}: ${code}`,
    `This code expires in ${env.OTP_TTL_MINUTES} minutes and can be used only once.`,
    '',
    'If you did not request this, you can ignore this email.',
    '— Saral Sewa (सरल सेवा)'
  ].join('\n');

  return sendMail({ to, subject, text });
}

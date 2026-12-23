import prisma from '../../config/prisma.js';
import { env } from '../../config/env.js';
import { ApiError, badRequest, conflict, forbidden, notFound, tooMany, unauthorized } from '../../utils/ApiError.js';
import { hashPassword, verifyPassword } from '../../infra/password.js';
import { generateOtpCode, hashOtp, safeEqualHex, maskEmail } from '../../infra/otp.js';
import { sendOtpEmail } from '../../infra/mailer.js';
import { writeAudit } from '../audit/audit.service.js';
import { issueSession, revokeAllUserSessions } from './token.service.js';
import { getSessionUser } from '../users/user.serializer.js';

const normalizeEmail = (email) => email.trim().toLowerCase();

async function issueOtp({ user, purpose, enforceCooldown = true }) {
  const now = new Date();
  if (enforceCooldown) {
    const latest = await prisma.otpToken.findFirst({
      where: { email: user.email, purpose },
      orderBy: { createdAt: 'desc' }
    });
    if (latest) {
      const elapsed = (now.getTime() - latest.createdAt.getTime()) / 1000;
      if (elapsed < env.OTP_RESEND_COOLDOWN_SECONDS) {
        const retryAfter = Math.ceil(env.OTP_RESEND_COOLDOWN_SECONDS - elapsed);
        throw new ApiError(429, `Please wait ${retryAfter} seconds before requesting another code`, { retryAfter }, 'OTP_COOLDOWN');
      }
    }
  }

  const code = generateOtpCode();
  const expiresAt = new Date(now.getTime() + env.OTP_TTL_MINUTES * 60 * 1000);

  await prisma.$transaction([
    prisma.otpToken.updateMany({
      where: { email: user.email, purpose, consumedAt: null },
      data: { consumedAt: now }
    }),
    prisma.otpToken.create({
      data: {
        userId: user.id,
        email: user.email,
        purpose,
        codeHash: hashOtp(user.email, purpose, code),
        expiresAt,
        maxAttempts: env.OTP_MAX_ATTEMPTS
      }
    })
  ]);

  await sendOtpEmail({ to: user.email, fullName: user.fullName, purpose, code });
  return { expiresInMinutes: env.OTP_TTL_MINUTES };
}

async function verifyOtpRecord({ email, purpose, code }) {
  const normalized = normalizeEmail(email);
  const record = await prisma.otpToken.findFirst({
    where: { email: normalized, purpose, consumedAt: null },
    orderBy: { createdAt: 'desc' }
  });

  if (!record) throw badRequest('No active verification code. Please request a new one.');
  if (record.expiresAt.getTime() <= Date.now()) {
    await prisma.otpToken.update({ where: { id: record.id }, data: { consumedAt: new Date() } });
    throw badRequest('Verification code has expired. Please request a new one.');
  }
  if (record.attempts >= record.maxAttempts) {
    throw tooMany('Too many incorrect attempts. Please request a new verification code.');
  }

  const candidate = hashOtp(normalized, purpose, code);
  if (!safeEqualHex(candidate, record.codeHash)) {
    const updated = await prisma.otpToken.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } }
    });
    if (updated.attempts >= updated.maxAttempts) {
      await prisma.otpToken.update({ where: { id: record.id }, data: { consumedAt: new Date() } });
      throw tooMany('Too many incorrect attempts. Please request a new verification code.');
    }
    throw badRequest('Invalid verification code');
  }

  await prisma.otpToken.update({ where: { id: record.id }, data: { consumedAt: new Date() } });
  return record;
}

export async function register(input) {
  const email = normalizeEmail(input.email);
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.status === 'PENDING_VERIFICATION') {
      throw new ApiError(409, 'This email is already registered but not verified. Request a new verification code.', { purpose: 'REGISTER' }, 'PENDING_VERIFICATION');
    }
    throw conflict('An account with this email already exists');
  }

  const role = await prisma.role.findUnique({ where: { code: input.role } });
  if (!role) throw badRequest('Invalid account type');

  if (input.role === 'PROVIDER') {
    const category = await prisma.category.findFirst({ where: { id: input.categoryId, isActive: true } });
    if (!category) throw badRequest('A valid active service category is required for providers', [{ field: 'categoryId', message: 'Invalid category' }]);
  }

  const passwordHash = await hashPassword(input.password);

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      fullName: input.fullName.trim(),
      phone: input.phone || null,
      city: input.city || null,
      roleId: role.id,
      status: 'PENDING_VERIFICATION',
      ...(input.role === 'PROVIDER'
        ? {
            providerProfile: {
              create: {
                categoryId: input.categoryId,
                experienceYears: input.experienceYears ?? 0,
                bio: input.bio || null,
                approvalStatus: 'PENDING'
              }
            }
          }
        : {})
    }
  });

  const meta = await issueOtp({ user, purpose: 'REGISTER', enforceCooldown: false });
  return {
    email,
    maskedEmail: maskEmail(email),
    purpose: 'REGISTER',
    requiresOtp: true,
    ...meta,
    message: 'Account created. Enter the verification code sent to your email.'
  };
}

export async function resendOtp({ email: rawEmail, purpose }) {
  const email = normalizeEmail(rawEmail);
  const user = await prisma.user.findUnique({ where: { email } });

  const eligible =
    user &&
    ((purpose === 'REGISTER' && user.status === 'PENDING_VERIFICATION') ||
      (purpose === 'LOGIN' && user.status === 'ACTIVE') ||
      (purpose === 'RESET_PASSWORD' && user.status === 'ACTIVE'));

  if (!eligible) {
    // Generic response avoids account enumeration.
    return { message: 'If the account is eligible, a new verification code has been sent.' };
  }

  const meta = await issueOtp({ user, purpose, enforceCooldown: true });
  return {
    email,
    maskedEmail: maskEmail(email),
    purpose,
    ...meta,
    message: 'If the account is eligible, a new verification code has been sent.'
  };
}

export async function login({ email: rawEmail, password }) {
  const email = normalizeEmail(rawEmail);
  const user = await prisma.user.findUnique({ where: { email }, include: { role: true } });
  if (!user) throw unauthorized('Invalid email or password');

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) throw unauthorized('Invalid email or password');

  if (user.status === 'PENDING_VERIFICATION') {
    throw new ApiError(403, 'Please verify your email first. Request a new code if needed.', { purpose: 'REGISTER', email }, 'EMAIL_NOT_VERIFIED');
  }
  if (user.status !== 'ACTIVE') {
    throw forbidden('This account has been blocked. Please contact support.');
  }

  const meta = await issueOtp({ user, purpose: 'LOGIN' });
  return {
    email,
    maskedEmail: maskEmail(email),
    purpose: 'LOGIN',
    requiresOtp: true,
    ...meta,
    message: 'We sent a verification code to your email. Enter it to finish signing in.'
  };
}

export async function verifyOtp({ email: rawEmail, purpose, code }, req, res) {
  const email = normalizeEmail(rawEmail);
  if (purpose === 'RESET_PASSWORD') throw badRequest('Use the password reset endpoint for reset codes');

  const record = await verifyOtpRecord({ email, purpose, code });
  const user = await prisma.user.findUnique({ where: { email }, include: { role: true } });
  if (!user) throw notFound('Account not found');

  if (purpose === 'REGISTER') {
    if (user.status !== 'PENDING_VERIFICATION') throw badRequest('This account is already verified');
    await prisma.user.update({
      where: { id: user.id },
      data: { status: 'ACTIVE', emailVerifiedAt: new Date(), lastLoginAt: new Date() }
    });
    user.status = 'ACTIVE';
  } else if (purpose === 'LOGIN') {
    if (user.status !== 'ACTIVE') throw forbidden('Account is not active');
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  }

  const session = await issueSession(user, req, res);
  await writeAudit({
    actorId: user.id,
    action: purpose === 'REGISTER' ? 'AUTH_REGISTER_VERIFIED' : 'AUTH_LOGIN',
    entityType: 'User',
    entityId: user.id,
    metadata: { otpId: record.id },
    ip: req.ip
  });
  return session;
}

export async function forgotPassword({ email: rawEmail }) {
  const email = normalizeEmail(rawEmail);
  const user = await prisma.user.findUnique({ where: { email } });
  if (user && user.status === 'ACTIVE') {
    try {
      await issueOtp({ user, purpose: 'RESET_PASSWORD', enforceCooldown: true });
    } catch (error) {
      if (!(error instanceof ApiError && error.code === 'OTP_COOLDOWN')) throw error;
    }
  }
  return { message: 'If an active account exists for this email, a password reset code has been sent.' };
}

export async function resetPassword({ email: rawEmail, code, newPassword }) {
  const email = normalizeEmail(rawEmail);
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.status !== 'ACTIVE') throw badRequest('Invalid or expired reset request');

  await verifyOtpRecord({ email, purpose: 'RESET_PASSWORD', code });
  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
    await revokeAllUserSessions(user.id, tx);
  });

  await writeAudit({ actorId: user.id, action: 'AUTH_PASSWORD_RESET', entityType: 'User', entityId: user.id, ip: null });
  return { message: 'Password reset successfully. Please sign in with your new password.' };
}

export async function changePassword(userId, { currentPassword, newPassword }, req, res) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw notFound('Account not found');

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) throw badRequest('Current password is incorrect', [{ field: 'currentPassword', message: 'Incorrect password' }]);

  const same = await verifyPassword(newPassword, user.passwordHash);
  if (same) throw badRequest('New password must be different from your current password', [{ field: 'newPassword', message: 'Choose a different password' }]);

  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
    await revokeAllUserSessions(user.id, tx);
  });
  res.clearCookie('saral_refresh', { path: '/api/v1/auth' });
  await writeAudit({ actorId: user.id, action: 'AUTH_PASSWORD_CHANGE', entityType: 'User', entityId: user.id, ip: req.ip });
  return { message: 'Password changed. Please sign in again with your new password.' };
}

export async function currentUser(userId) {
  const user = await getSessionUser(userId);
  if (!user) throw notFound('Account not found');
  return user;
}

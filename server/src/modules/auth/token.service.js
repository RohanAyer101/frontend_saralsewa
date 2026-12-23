import jwt from 'jsonwebtoken';
import prisma from '../../config/prisma.js';
import { env } from '../../config/env.js';
import { unauthorized, forbidden } from '../../utils/ApiError.js';
import {
  REFRESH_COOKIE,
  refreshCookieOptions,
  refreshExpiryDate,
  hashToken,
  generateOpaqueToken
} from '../../infra/tokens.js';
import { getSessionUser } from '../users/user.serializer.js';

export function signAccessToken(user, refreshTokenId) {
  return jwt.sign(
    { sub: user.id, role: user.role?.code ?? user.role, sid: refreshTokenId, type: 'access' },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_TTL }
  );
}

export function verifyAccessToken(token) {
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
  if (payload.type !== 'access' || !payload.sub || !payload.sid) throw new Error('Invalid access token');
  return payload;
}

export async function issueSession(user, req, res) {
  const rawRefresh = generateOpaqueToken();
  const tokenHash = hashToken(rawRefresh);
  const expiresAt = refreshExpiryDate();

  const record = await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
      userAgent: (req.headers['user-agent'] || '').slice(0, 255),
      ip: req.ip || null
    }
  });

  const accessToken = signAccessToken(user, record.id);
  res.cookie(REFRESH_COOKIE, rawRefresh, refreshCookieOptions());
  const sessionUser = await getSessionUser(user.id);
  return { accessToken, user: sessionUser };
}

export async function rotateRefreshSession(rawToken, req, res) {
  if (!rawToken) throw unauthorized('Refresh session missing');

  const tokenHash = hashToken(rawToken);
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: { include: { role: true } } }
  });

  if (!existing) throw unauthorized('Refresh session is invalid');

  if (existing.revokedAt) {
    // Reuse of an already-rotated/revoked token: revoke the whole session family.
    await prisma.refreshToken.updateMany({
      where: { userId: existing.userId, revokedAt: null },
      data: { revokedAt: new Date() }
    });
    throw unauthorized('Refresh session was already used. Please sign in again.');
  }

  if (existing.expiresAt.getTime() <= Date.now()) {
    await prisma.refreshToken.update({ where: { id: existing.id }, data: { revokedAt: new Date() } });
    throw unauthorized('Refresh session has expired');
  }

  if (existing.user.status !== 'ACTIVE') throw forbidden('Account is not active');

  const newRaw = generateOpaqueToken();
  const newHash = hashToken(newRaw);
  const expiresAt = refreshExpiryDate();

  const newRecord = await prisma.$transaction(async (tx) => {
    await tx.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date(), replacedBy: newHash }
    });
    return tx.refreshToken.create({
      data: {
        userId: existing.userId,
        tokenHash: newHash,
        expiresAt,
        userAgent: (req.headers['user-agent'] || '').slice(0, 255),
        ip: req.ip || null
      }
    });
  });

  const accessToken = signAccessToken(existing.user, newRecord.id);
  res.cookie(REFRESH_COOKIE, newRaw, refreshCookieOptions());
  const user = await getSessionUser(existing.userId);
  return { accessToken, user };
}

export async function revokeRefreshToken(rawToken) {
  if (!rawToken) return;
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashToken(rawToken), revokedAt: null },
    data: { revokedAt: new Date() }
  });
}

export async function revokeAllUserSessions(userId, tx = prisma) {
  await tx.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() }
  });
}

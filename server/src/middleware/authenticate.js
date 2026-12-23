import { forbidden, unauthorized } from '../utils/ApiError.js';
import { verifyAccessToken } from '../modules/auth/token.service.js';
import prisma from '../config/prisma.js';

export async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw unauthorized('Missing access token');

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw unauthorized('Access token is invalid or expired');
    }

    const [user, session] = await Promise.all([
      prisma.user.findUnique({
        where: { id: payload.sub },
        include: {
          role: { include: { permissions: { include: { permission: true } } } },
          providerProfile: { select: { id: true, approvalStatus: true, isActive: true, categoryId: true } }
        }
      }),
      prisma.refreshToken.findFirst({
        where: { id: payload.sid, userId: payload.sub, revokedAt: null, expiresAt: { gt: new Date() } },
        select: { id: true }
      })
    ]);

    if (!user) throw unauthorized('Account no longer exists');
    if (!session) throw unauthorized('Session has ended. Please sign in again.');
    if (user.status !== 'ACTIVE') throw forbidden('Account is not active');

    req.user = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role.code,
      status: user.status,
      providerProfile: user.providerProfile,
      permissions: new Set(user.role.permissions.map((rp) => rp.permission.code))
    };
    next();
  } catch (error) {
    next(error);
  }
}

export function authorize(...requiredPermissions) {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    const missing = requiredPermissions.filter((p) => !req.user.permissions.has(p));
    if (missing.length > 0) return next(forbidden('Insufficient permissions'));
    return next();
  };
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden('This portal is not available for your role'));
    return next();
  };
}

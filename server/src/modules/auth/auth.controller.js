import { asyncHandler, ok, created } from '../../utils/http.js';
import { unauthorized } from '../../utils/ApiError.js';
import { REFRESH_COOKIE, clearRefreshCookie } from '../../infra/tokens.js';
import * as authService from './auth.service.js';
import { rotateRefreshSession, revokeRefreshToken } from './token.service.js';

export const register = asyncHandler(async (req, res) => {
  const data = await authService.register(req.body);
  return created(res, data, data.message);
});

export const login = asyncHandler(async (req, res) => {
  const data = await authService.login(req.body);
  return ok(res, data, data.message);
});

export const verifyOtp = asyncHandler(async (req, res) => {
  const data = await authService.verifyOtp(req.body, req, res);
  return ok(res, data, 'Verification successful');
});

export const resendOtp = asyncHandler(async (req, res) => {
  const data = await authService.resendOtp(req.body);
  return ok(res, data, data.message);
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const data = await authService.forgotPassword(req.body);
  return ok(res, data, data.message);
});

export const resetPassword = asyncHandler(async (req, res) => {
  const data = await authService.resetPassword(req.body);
  return ok(res, data, data.message);
});

export const changePassword = asyncHandler(async (req, res) => {
  const data = await authService.changePassword(req.user.id, req.body, req, res);
  return ok(res, data, data.message);
});

export const refreshToken = asyncHandler(async (req, res) => {
  try {
    const data = await rotateRefreshSession(req.cookies?.[REFRESH_COOKIE], req, res);
    return ok(res, data, 'Session refreshed');
  } catch (error) {
    clearRefreshCookie(res);
    throw error;
  }
});

export const logout = asyncHandler(async (req, res) => {
  await revokeRefreshToken(req.cookies?.[REFRESH_COOKIE]);
  clearRefreshCookie(res);
  return ok(res, null, 'Signed out');
});

export const currentUser = asyncHandler(async (req, res) => {
  if (!req.user) throw unauthorized();
  const user = await authService.currentUser(req.user.id);
  return ok(res, { user });
});

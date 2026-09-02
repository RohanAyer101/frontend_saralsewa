import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import api, {
  refreshAccessToken,
  setAccessToken,
  setSessionExpiredHandler
} from '../lib/apiClient.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      setAccessToken(null);
      setUser(null);
      queryClient.clear();
    });
    return () => setSessionExpiredHandler(null);
  }, [queryClient]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const payload = await refreshAccessToken();
        if (!cancelled && payload?.user) setUser(payload.user);
      } catch {
        if (!cancelled) {
          setAccessToken(null);
          setUser(null);
        }
      } finally {
        if (!cancelled) setAuthReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const response = await api.post('/auth/login', { email, password }, { skipAuth: true });
    return response.data.data;
  }, []);

  const register = useCallback(async (payload) => {
    const response = await api.post('/auth/register', payload, { skipAuth: true });
    return response.data.data;
  }, []);

  const verifyOtp = useCallback(async ({ email, purpose, code }) => {
    const response = await api.post('/auth/verify-otp', { email, purpose, code }, { skipAuth: true });
    const data = response.data.data;
    setAccessToken(data.accessToken);
    setUser(data.user);
    return data.user;
  }, []);

  const resendOtp = useCallback(async ({ email, purpose }) => {
    const response = await api.post('/auth/resend-otp', { email, purpose }, { skipAuth: true });
    return response.data.data;
  }, []);

  const forgotPassword = useCallback(async (email) => {
    const response = await api.post('/auth/forget-password', { email }, { skipAuth: true });
    return response.data.data;
  }, []);

  const resetPassword = useCallback(async ({ email, code, newPassword }) => {
    const response = await api.post('/auth/reset-password', { email, code, newPassword }, { skipAuth: true });
    return response.data.data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout', null, { skipAuth: true });
    } catch {
      // Even if the server is unreachable, clear local session state.
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const changePassword = useCallback(
    async ({ currentPassword, newPassword }) => {
      const response = await api.post('/auth/change-password', { currentPassword, newPassword });
      clearSession();
      return response.data.data;
    },
    [clearSession]
  );

  const updateUser = useCallback((nextUser) => {
    setUser(nextUser);
  }, []);

  const value = useMemo(
    () => ({
      user,
      authReady,
      isAuthenticated: Boolean(user),
      login,
      register,
      verifyOtp,
      resendOtp,
      forgotPassword,
      resetPassword,
      logout,
      changePassword,
      updateUser
    }),
    [user, authReady, login, register, verifyOtp, resendOtp, forgotPassword, resetPassword, logout, changePassword, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

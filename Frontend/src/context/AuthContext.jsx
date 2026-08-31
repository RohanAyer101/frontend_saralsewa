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

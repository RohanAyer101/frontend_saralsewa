import axios from 'axios';
import { API_BASE_URL } from './env.js';

// Access token is kept in memory only. Refresh token lives in an HttpOnly cookie.
let accessToken = null;
let refreshPromise = null;
let onSessionExpired = null;

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 30000
});

const refreshClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 30000
});

export function getAccessToken() {
  return accessToken;
}

export function setAccessToken(token) {
  accessToken = token || null;
}

export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler;
}

const AUTH_SKIP_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/verify-otp',
  '/auth/resend-otp',
  '/auth/forget-password',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/refresh-token',
  '/auth/refresh',
  '/auth/logout'
];

function isSkippedAuthRequest(config) {
  const url = config?.url || '';
  return AUTH_SKIP_PATHS.some((path) => url.includes(path));
}

export async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = refreshClient
      .post('/auth/refresh-token')
      .then((response) => {
        const payload = response.data?.data;
        setAccessToken(payload?.accessToken || null);
        return payload;
      })
      .catch((error) => {
        setAccessToken(null);
        throw error;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

api.interceptors.request.use((config) => {
  if (accessToken && !config.skipAuth) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;

    if (status === 401 && original && !original._retry && !original.skipAuth && !isSkippedAuthRequest(original)) {
      original._retry = true;
      try {
        const payload = await refreshAccessToken();
        if (!payload?.accessToken) throw error;
        original.headers = original.headers || {};
        original.headers.Authorization = `Bearer ${payload.accessToken}`;
        return api(original);
      } catch (refreshError) {
        setAccessToken(null);
        if (onSessionExpired) onSessionExpired();
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  }
);

export { refreshClient };
export default api;

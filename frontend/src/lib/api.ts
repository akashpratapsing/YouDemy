import axios, { AxiosError, type AxiosRequestConfig, type AxiosResponse } from 'axios';
import type { ApiEnvelope, ApiErrorPayload, AuthResponse } from '@/types/api';

const LEGACY_TOKEN_KEY = 'youdemy.token';

let accessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

// Remove any access token persisted by the previous auth implementation.
if (typeof localStorage !== 'undefined') {
  try {
    localStorage.removeItem(LEGACY_TOKEN_KEY);
  } catch {
    // Ignore storage access failures (private browsing / restricted contexts).
  }
}

const refreshClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api',
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
  withCredentials: true,
});

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api',
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
  withCredentials: true,
});

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

function isAuthEndpoint(url: string | undefined): boolean {
  if (!url) return false;
  return url.includes('/auth/login')
    || url.includes('/auth/register')
    || url.includes('/auth/refresh')
    || url.includes('/auth/logout');
}

function notifyUnauthorized(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('youdemy:unauthorized'));
  }
}

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = refreshClient.post<ApiEnvelope<AuthResponse>>('/auth/refresh')
      .then((response) => {
        const token = response.data?.data?.token;
        if (!token) throw new Error('Refresh response did not include an access token.');
        setAccessToken(token);
        return token;
      })
      .catch((error) => {
        setAccessToken(null);
        notifyUnauthorized();
        throw error;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorPayload>) => {
    const status = error.response?.status;
    const original = error.config as (AxiosRequestConfig & { _retry?: boolean }) | undefined;

    if (status === 401 && original && !original._retry && !isAuthEndpoint(original.url)) {
      original._retry = true;
      try {
        const token = await refreshAccessToken();
        if (token) {
          original.headers = original.headers ?? {};
          (original.headers as Record<string, string>).Authorization = `Bearer ${token}`;
          return api(original);
        }
      } catch {
        return Promise.reject(error);
      }
    }

    if (status === 401 && !isAuthEndpoint(original?.url)) {
      const hadSession = accessToken !== null;
      setAccessToken(null);
      if (hadSession) notifyUnauthorized();
    }
    return Promise.reject(error);
  },
);

export function unwrap<T>(response: AxiosResponse<ApiEnvelope<T>>): T {
  return response.data.data;
}

export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    const payload = error.response?.data;
    if (payload?.message) return payload.message;
    if (error.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
    if (!error.response) return 'Unable to reach the server. Check your connection.';
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function getFieldErrors(error: unknown): Record<string, string> {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    return error.response?.data?.fieldErrors ?? {};
  }
  return {};
}

export function isConflictError(error: unknown): boolean {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  return status === 409 || (axios.isAxiosError(error) && error.response?.status === 409);
}

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, setAccessToken, unwrap } from '@/lib/api';
import type { ApiEnvelope, AuthResponse, User } from '@/types/api';

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Dedupe concurrent session restores (e.g. React StrictMode double-mount in dev)
// so two refreshes never replay the same cookie and trigger reuse detection.
let restorePromise: Promise<string> | null = null;

function restoreSessionToken(): Promise<string> {
  if (!restorePromise) {
    restorePromise = api.post<ApiEnvelope<AuthResponse>>('/auth/refresh')
      .then((response) => {
        const token = response.data?.data?.token;
        if (!token) throw new Error('Refresh response did not include an access token.');
        return token;
      })
      .finally(() => {
        restorePromise = null;
      });
  }
  return restorePromise;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const restore = async () => {
      try {
        // Remove any access token persisted by the previous auth implementation.
        window.localStorage.removeItem('youdemy.token');
        const token = await restoreSessionToken();
        if (!active) return;
        setAccessToken(token);
        const me = await api.get<ApiEnvelope<User>>('/auth/me');
        if (active) setUser(unwrap(me));
      } catch {
        if (active) {
          setAccessToken(null);
          setUser(null);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void restore();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      setAccessToken(null);
      setUser(null);
      queryClient.clear();
    };
    window.addEventListener('youdemy:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('youdemy:unauthorized', handleUnauthorized);
  }, [queryClient]);

  const establishSession = useCallback((response: AuthResponse) => {
    setAccessToken(response.token);
    setUser(response.user);
    return response.user;
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await api.post<ApiEnvelope<AuthResponse>>('/auth/login', { email, password });
    return establishSession(unwrap(response));
  }, [establishSession]);

  const register = useCallback(async (email: string, password: string) => {
    const response = await api.post<ApiEnvelope<AuthResponse>>('/auth/register', { email, password });
    return establishSession(unwrap(response));
  }, [establishSession]);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setAccessToken(null);
      setUser(null);
      queryClient.clear();
    }
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    isLoading,
    isAuthenticated: Boolean(user),
    login,
    register,
    logout,
  }), [user, isLoading, login, register, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}

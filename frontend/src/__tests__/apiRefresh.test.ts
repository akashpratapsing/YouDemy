import { AxiosError, type AxiosInstance, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiEnvelope, AuthResponse } from '@/types/api';

const user = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'student@example.com',
  createdAt: '2026-01-01T00:00:00.000Z',
};

function envelope<T>(data: T): ApiEnvelope<T> {
  return { success: true, data, message: null, timestamp: new Date().toISOString() };
}

function response<T>(config: InternalAxiosRequestConfig, data: T, status = 200): AxiosResponse<T> {
  return { data, status, statusText: status === 200 ? 'OK' : 'Unauthorized', headers: {}, config };
}

function unauthorized(config: InternalAxiosRequestConfig) {
  return new AxiosError(
    'Unauthorized',
    'ERR_BAD_REQUEST',
    config,
    undefined,
    response(config, {
      success: false,
      code: 'UNAUTHORIZED',
      message: 'Unauthorized',
      timestamp: '',
      path: config.url ?? '',
    }, 401),
  );
}

function authSession(): ApiEnvelope<AuthResponse> {
  return envelope({ token: 'fresh-token', tokenType: 'Bearer', user });
}

describe('Axios refresh-token interceptor', () => {
  let api: AxiosInstance;
  let refreshClient: AxiosInstance;
  let setAccessToken: (token: string | null) => void;
  let getAccessToken: () => string | null;

  beforeEach(async () => {
    vi.resetModules();
    window.localStorage.clear();
    const { default: axios } = await import('axios');
    const originalCreate = axios.create;
    const instances: AxiosInstance[] = [];
    vi.spyOn(axios, 'create').mockImplementation((config) => {
      const instance = originalCreate(config);
      instances.push(instance);
      return instance;
    });
    const apiModule = await import('@/lib/api');
    api = apiModule.api;
    setAccessToken = apiModule.setAccessToken;
    getAccessToken = apiModule.getAccessToken;
    [refreshClient, api] = [instances[0], instances[1]];
  });

  afterEach(() => {
    vi.restoreAllMocks();
    setAccessToken(null);
  });

  it('single-flights refresh for concurrent 401s and retries with the new access token', async () => {
    const seenAuthHeaders: Array<string | undefined> = [];
    api.defaults.adapter = (config) => {
      seenAuthHeaders.push(config.headers?.Authorization as string | undefined);
      if (config.headers?.Authorization !== 'Bearer fresh-token') {
        return Promise.reject({ ...unauthorized(config), config });
      }
      return Promise.resolve(response(config, envelope({ ok: true })));
    };

    let resolveRefresh!: (value: AxiosResponse<ApiEnvelope<AuthResponse>>) => void;
    const refreshConfigs: InternalAxiosRequestConfig[] = [];
    refreshClient.defaults.adapter = (config) => {
      refreshConfigs.push(config);
      return new Promise((resolve) => {
        resolveRefresh = resolve;
      });
    };

    setAccessToken('expired-token');
    const first = api.get('/user/playlists');
    const second = api.get('/user/dashboard');

    // Both requests fail with 401 before the refresh settles; only one refresh is sent.
    await vi.waitFor(() => expect(refreshConfigs).toHaveLength(1));
    expect(refreshConfigs[0].url).toBe('/auth/refresh');
    expect(refreshConfigs[0].withCredentials).toBe(true);
    expect(refreshConfigs[0].headers?.['X-Requested-With']).toBe('XMLHttpRequest');
    expect(refreshConfigs[0].headers?.Authorization).toBeUndefined();

    resolveRefresh(response(refreshConfigs[0], authSession()));
    const results = await Promise.all([first, second]);

    expect(results.map((r) => r.data.data.ok)).toEqual([true, true]);
    expect(refreshConfigs).toHaveLength(1);
    expect(seenAuthHeaders.filter((h) => h === 'Bearer fresh-token')).toHaveLength(2);
    expect(getAccessToken()).toBe('fresh-token');
    expect(window.localStorage.getItem('youdemy.token')).toBeNull();
  });

  it('clears in-memory auth state and dispatches unauthorized once when refresh fails', async () => {
    const onUnauthorized = vi.fn();
    window.addEventListener('youdemy:unauthorized', onUnauthorized);

    api.defaults.adapter = (config) => Promise.reject({ ...unauthorized(config), config });
    let refreshCalls = 0;
    refreshClient.defaults.adapter = (config) => {
      refreshCalls += 1;
      return Promise.reject({ ...unauthorized(config), config });
    };

    setAccessToken('expired-token');
    await Promise.all([
      expect(api.get('/user/playlists')).rejects.toMatchObject({ response: { status: 401 } }),
      expect(api.get('/user/dashboard')).rejects.toMatchObject({ response: { status: 401 } }),
    ]);

    expect(refreshCalls).toBe(1);
    expect(getAccessToken()).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem('youdemy.token')).toBeNull();
    window.removeEventListener('youdemy:unauthorized', onUnauthorized);
  });

  it('never attempts refresh for auth endpoints', async () => {
    const onUnauthorized = vi.fn();
    window.addEventListener('youdemy:unauthorized', onUnauthorized);

    api.defaults.adapter = (config) => Promise.reject({ ...unauthorized(config), config });
    let refreshCalls = 0;
    refreshClient.defaults.adapter = (config) => {
      refreshCalls += 1;
      return Promise.resolve(response(config, authSession()));
    };

    setAccessToken('stale-token');
    await Promise.all(
      ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout', '/auth/logout-all'].map((url) =>
        expect(api.post(url)).rejects.toMatchObject({ response: { status: 401 } }),
      ),
    );

    expect(refreshCalls).toBe(0);
    expect(onUnauthorized).not.toHaveBeenCalled();
    window.removeEventListener('youdemy:unauthorized', onUnauthorized);
  });

  it('does not retry indefinitely when a freshly refreshed access token is still rejected', async () => {
    const onUnauthorized = vi.fn();
    window.addEventListener('youdemy:unauthorized', onUnauthorized);

    let apiCalls = 0;
    api.defaults.adapter = (config) => {
      apiCalls += 1;
      return Promise.reject({ ...unauthorized(config), config });
    };
    let refreshCalls = 0;
    refreshClient.defaults.adapter = (config) => {
      refreshCalls += 1;
      return Promise.resolve(response(config, authSession()));
    };

    setAccessToken('expired-token');
    await expect(api.get('/auth/me')).rejects.toMatchObject({ response: { status: 401 } });

    expect(apiCalls).toBe(2); // original + single retry
    expect(refreshCalls).toBe(1);
    expect(getAccessToken()).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    window.removeEventListener('youdemy:unauthorized', onUnauthorized);
  });
});

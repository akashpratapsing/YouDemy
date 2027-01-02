import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { AuthProvider, useAuth } from '@/auth/AuthContext';
import { api, getAccessToken, setAccessToken } from '@/lib/api';
import { envelope, renderApp, renderRoute } from '@/test/utils';

const user = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'student@example.com',
  createdAt: '2026-01-01T00:00:00.000Z',
};

function apiError(message: string) {
  return new AxiosError(
    message,
    'ERR_BAD_REQUEST',
    undefined,
    undefined,
    {
      data: { success: false, code: 'INVALID_CREDENTIALS', message, timestamp: '', path: '/api/auth/login' },
      status: 401,
      statusText: 'Unauthorized',
      headers: {},
      config: {} as never,
    },
  );
}

describe('authentication flows', () => {
  beforeEach(() => {
    setAccessToken(null);
  });

  it('signs in, stores the access token in memory, and redirects to the requested page', async () => {
    const post = vi.spyOn(api, 'post').mockImplementation((url: string) => {
      if (url === '/auth/refresh') return Promise.reject(apiError('No session'));
      if (url === '/auth/login') return Promise.resolve({ data: envelope({ token: 'login-token', tokenType: 'Bearer', user }) } as never);
      return Promise.reject(new Error(`Unexpected POST ${url}`));
    });

    renderRoute(<LoginPage />, { route: '/login', path: '/login', withAuth: true });
    const userEventSetup = userEvent.setup();

    await userEventSetup.type(screen.getByLabelText(/email address/i), user.email);
    await userEventSetup.type(screen.getByLabelText('Password', { exact: true }), 'password123');
    await userEventSetup.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Dashboard home')).toBeInTheDocument();
    expect(getAccessToken()).toBe('login-token');
    expect(post).toHaveBeenCalledWith('/auth/login', {
      email: user.email,
      password: 'password123',
    });
  });

  it('shows a server error message when credentials are rejected', async () => {
    vi.spyOn(api, 'post').mockImplementation((url: string) => {
      if (url === '/auth/refresh') return Promise.reject(apiError('No session'));
      if (url === '/auth/login') return Promise.reject(apiError('Invalid email or password.'));
      return Promise.reject(new Error(`Unexpected POST ${url}`));
    });

    renderRoute(<LoginPage />, { route: '/login', path: '/login', withAuth: true });
    const userEventSetup = userEvent.setup();

    await userEventSetup.type(screen.getByLabelText(/email address/i), user.email);
    await userEventSetup.type(screen.getByLabelText('Password', { exact: true }), 'wrong-password');
    await userEventSetup.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
    expect(getAccessToken()).toBeNull();
  });

  it('validates registration input before calling the API', async () => {
    const post = vi.spyOn(api, 'post').mockImplementation((url: string) => {
      if (url === '/auth/refresh') return Promise.reject(apiError('No session'));
      return Promise.reject(new Error(`Unexpected POST ${url}`));
    });

    renderRoute(<RegisterPage />, { route: '/register', path: '/register', withAuth: true });
    const userEventSetup = userEvent.setup();

    await userEventSetup.type(screen.getByLabelText(/email address/i), user.email);
    await userEventSetup.type(screen.getByLabelText(/^password$/i), 'password123');
    await userEventSetup.type(screen.getByLabelText(/confirm password/i), 'different123');
    await userEventSetup.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Passwords do not match.');
    expect(post).toHaveBeenCalledTimes(1); // only restore refresh attempt
    expect(post).toHaveBeenCalledWith('/auth/refresh');
  });

  it('registers a new account and starts an authenticated session', async () => {
    const post = vi.spyOn(api, 'post').mockImplementation((url: string) => {
      if (url === '/auth/refresh') return Promise.reject(apiError('No session'));
      if (url === '/auth/register') return Promise.resolve({ data: envelope({ token: 'register-token', tokenType: 'Bearer', user }) } as never);
      return Promise.reject(new Error(`Unexpected POST ${url}`));
    });

    renderRoute(<RegisterPage />, { route: '/register', path: '/register', withAuth: true });
    const userEventSetup = userEvent.setup();

    await userEventSetup.type(screen.getByLabelText(/email address/i), user.email);
    await userEventSetup.type(screen.getByLabelText(/^password$/i), 'password123');
    await userEventSetup.type(screen.getByLabelText(/confirm password/i), 'password123');
    await userEventSetup.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText('Dashboard home')).toBeInTheDocument();
    expect(getAccessToken()).toBe('register-token');
    expect(post).toHaveBeenCalledWith('/auth/register', {
      email: user.email,
      password: 'password123',
    });
  });

  it('restores an existing session via refresh cookie on reload', async () => {
    const post = vi.spyOn(api, 'post').mockImplementation((url: string) => {
      if (url === '/auth/refresh') return Promise.resolve({ data: envelope({ token: 'refreshed-token', tokenType: 'Bearer', user }) } as never);
      return Promise.reject(new Error(`Unexpected POST ${url}`));
    });
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: envelope(user) } as never);

    function SessionProbe() {
      const { user: currentUser, isLoading } = useAuth();
      return <div>{isLoading ? 'Checking session' : (currentUser?.email ?? 'Anonymous')}</div>;
    }

    renderRoute(<SessionProbe />, { withAuth: true });

    expect(await screen.findByText(user.email)).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/auth/refresh');
    expect(get).toHaveBeenCalledWith('/auth/me');
    expect(getAccessToken()).toBe('refreshed-token');
  });

  it('dedupes concurrent session restores so a single refresh cookie is not replayed', async () => {
    let resolveRefresh!: (value: unknown) => void;
    const post = vi.spyOn(api, 'post').mockImplementation((url: string) => {
      if (url === '/auth/refresh') {
        return new Promise((resolve) => { resolveRefresh = resolve; }) as never;
      }
      return Promise.reject(new Error(`Unexpected POST ${url}`));
    });
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: envelope(user) } as never);

    function Probe() {
      const { user: currentUser, isLoading } = useAuth();
      return <div>{isLoading ? 'Checking session' : (currentUser?.email ?? 'Anonymous')}</div>;
    }

    renderApp(
      <>
        <AuthProvider><Probe /></AuthProvider>
        <AuthProvider><Probe /></AuthProvider>
      </>,
    );

    expect(post).toHaveBeenCalledTimes(1);
    resolveRefresh({ data: envelope({ token: 'deduped-token', tokenType: 'Bearer', user }) });

    expect(await screen.findAllByText(user.email)).toHaveLength(2);
    expect(post).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith('/auth/me');
    expect(getAccessToken()).toBe('deduped-token');
  });

  it('logs out via the server and clears the in-memory access token', async () => {
    const post = vi.spyOn(api, 'post').mockImplementation((url: string) => {
      if (url === '/auth/refresh') return Promise.resolve({ data: envelope({ token: 'refreshed-token', tokenType: 'Bearer', user }) } as never);
      if (url === '/auth/logout') return Promise.resolve({ data: envelope(null) } as never);
      return Promise.reject(new Error(`Unexpected POST ${url}`));
    });
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: envelope(user) } as never);

    function LogoutProbe() {
      const { user: currentUser, logout } = useAuth();
      return (
        <div>
          <span>{currentUser ? 'signed-in' : 'signed-out'}</span>
          <button type="button" onClick={() => void logout()}>Sign out</button>
        </div>
      );
    }

    renderRoute(<LogoutProbe />, { withAuth: true });
    expect(await screen.findByText('signed-in')).toBeInTheDocument();
    expect(getAccessToken()).toBe('refreshed-token');

    await userEvent.setup().click(screen.getByRole('button', { name: /sign out/i }));

    expect(await screen.findByText('signed-out')).toBeInTheDocument();
    expect(getAccessToken()).toBeNull();
    expect(post).toHaveBeenCalledWith('/auth/logout');
    expect(get).toHaveBeenCalledWith('/auth/me');
  });

  it('removes any legacy access token persisted in localStorage on load', async () => {
    localStorage.setItem('youdemy.token', 'old-jwt');
    vi.spyOn(api, 'post').mockRejectedValue(apiError('No session'));

    function SessionProbe() {
      const { isLoading, isAuthenticated } = useAuth();
      return <div>{isLoading ? 'Checking session' : (isAuthenticated ? 'signed-in' : 'signed-out')}</div>;
    }

    renderRoute(<SessionProbe />, { withAuth: true });
    expect(await screen.findByText('signed-out')).toBeInTheDocument();
    expect(localStorage.getItem('youdemy.token')).toBeNull();
    expect(getAccessToken()).toBeNull();
  });
});

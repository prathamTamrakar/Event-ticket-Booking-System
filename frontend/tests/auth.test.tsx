import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import {
  apiClient,
  authApi,
  eventsApi,
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
} from '../src/services/api';

function renderAt(route: string) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <App />
    </MemoryRouter>,
  );
}

describe('Frontend Authentication & Role-Based Navigation', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.spyOn(eventsApi, 'list').mockResolvedValue([]);
  });

  it('validates registration inputs and shows error without calling API', async () => {
    const user = userEvent.setup();
    const registerSpy = vi.spyOn(authApi, 'register');
    renderAt('/register');

    await user.type(screen.getByLabelText(/full name/i), 'A');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/at least 2 characters/i);
    expect(registerSpy).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/full name/i));
    await user.type(screen.getByLabelText(/full name/i), 'Alice');
    await user.type(screen.getByLabelText(/email address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'short');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/at least 8 characters/i);
    expect(registerSpy).not.toHaveBeenCalled();
  });

  it('submits registration, disables button while pending, and navigates on success', async () => {
    const user = userEvent.setup();
    let resolveRegister!: (value: Awaited<ReturnType<typeof authApi.register>>) => void;
    vi.spyOn(authApi, 'register').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRegister = resolve;
        }),
    );

    renderAt('/register');
    await user.type(screen.getByLabelText(/full name/i), 'Alice Johnson');
    await user.type(screen.getByLabelText(/email address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');

    const submitBtn = screen.getByRole('button', { name: /create account/i });
    await user.click(submitBtn);

    expect(screen.getByRole('button', { name: /creating account/i })).toBeDisabled();

    resolveRegister({
      token: 'jwt-token-1',
      user: {
        id: 'u-1',
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'USER',
        createdAt: new Date().toISOString(),
      },
    });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /discover events/i })).toBeInTheDocument();
    });
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('jwt-token-1');
  });

  it('displays API error when login fails', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'login').mockRejectedValue(new Error('Invalid email or password'));

    renderAt('/login');
    await user.type(screen.getByLabelText(/email address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'WrongPassword!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/invalid email or password/i);
    });
  });

  it('hides Admin Dashboard link and blocks /admin route for normal USER', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'user-token');
    localStorage.setItem(
      USER_STORAGE_KEY,
      JSON.stringify({
        id: 'u-1',
        name: 'Regular User',
        email: 'user@example.com',
        role: 'USER',
        createdAt: new Date().toISOString(),
      }),
    );

    renderAt('/admin');

    expect(screen.queryByRole('link', { name: /admin dashboard/i })).not.toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /discover events/i })).toBeInTheDocument();
      expect(screen.getByText(/no events found/i)).toBeInTheDocument();
    });
  });

  it('shows Admin Dashboard link and renders /admin for ADMIN user', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'admin-token');
    localStorage.setItem(
      USER_STORAGE_KEY,
      JSON.stringify({
        id: 'a-1',
        name: 'Admin User',
        email: 'admin@example.com',
        role: 'ADMIN',
        createdAt: new Date().toISOString(),
      }),
    );

    renderAt('/admin');

    expect(screen.getByRole('link', { name: /admin dashboard/i })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /admin dashboard/i })).toBeInTheDocument();
      expect(screen.getByText(/no events created yet/i)).toBeInTheDocument();
    });
  });

  it('clears session and redirects to Sign in when a protected API returns 401', async () => {
    vi.restoreAllMocks();
    localStorage.setItem(TOKEN_STORAGE_KEY, 'expired-token');
    localStorage.setItem(
      USER_STORAGE_KEY,
      JSON.stringify({
        id: 'u-1',
        name: 'Expired User',
        email: 'expired@example.com',
        role: 'USER',
        createdAt: new Date().toISOString(),
      }),
    );

    const originalAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = async (config) => {
      throw new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, null, {
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config,
        data: { error: { message: 'Invalid or expired authentication token' } },
      });
    };

    try {
      renderAt('/');

      await waitFor(() => {
        expect(screen.getByRole('heading', { name: /sign in to eventora/i })).toBeInTheDocument();
      });
      expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
      expect(localStorage.getItem(USER_STORAGE_KEY)).toBeNull();
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });
});

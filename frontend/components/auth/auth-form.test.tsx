// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthForm } from './auth-form';
import { SignOutButton } from './sign-out-button';

const mocks = vi.hoisted(() => ({
  router: { replace: vi.fn(), refresh: vi.fn() },
  getSession: vi.fn(),
  signInEmail: vi.fn(),
  signUpEmail: vi.fn(),
  signOut: vi.fn(),
  redirectToLogin: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => mocks.router }));
vi.mock('@/lib/auth/navigation', () => ({ redirectToLogin: mocks.redirectToLogin }));
vi.mock('@/lib/auth/client', () => ({
  authClient: {
    getSession: mocks.getSession,
    signIn: { email: mocks.signInEmail },
    signUp: { email: mocks.signUpEmail },
    signOut: mocks.signOut,
  },
}));

function getForm(buttonName: string): HTMLFormElement {
  const button = screen.getByRole('button', { name: buttonName });
  const form = button.closest('form');
  if (!form) throw new Error('Expected a form element.');
  return form;
}

function fillCredentials(email: string, password: string): void {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('AuthForm interactions', () => {
  it('stays on the form instead of bouncing to the dashboard for a cached session', () => {
    mocks.getSession.mockResolvedValue({ data: { session: { token: 'expired-token' } } });

    render(<AuthForm mode="login" />);

    expect(mocks.getSession).not.toHaveBeenCalled();
    expect(mocks.router.replace).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Welcome' })).toBeTruthy();
  });

  it('stays on the form when no session exists', () => {
    mocks.getSession.mockResolvedValue({ data: null });

    render(<AuthForm mode="login" />);

    expect(mocks.router.replace).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Welcome' })).toBeTruthy();
  });

  it('shows validation errors and clears them when the user types', async () => {
    mocks.getSession.mockResolvedValue({ data: null });
    render(<AuthForm mode="login" />);

    fireEvent.submit(getForm('Log in'));

    expect(await screen.findByText('Enter your email address.')).toBeTruthy();
    expect(screen.getByText('Enter your password.')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'user@example.com' } });
    expect(screen.queryByText('Enter your email address.')).toBeNull();

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
    expect(screen.queryByText('Enter your password.')).toBeNull();
  });

  it('logs in and redirects to the dashboard', async () => {
    mocks.getSession.mockResolvedValue({ data: null });
    let resolveSignIn: (value: unknown) => void = () => undefined;
    mocks.signInEmail.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSignIn = resolve;
        }),
    );
    render(<AuthForm mode="login" />);

    fillCredentials(' user@example.com ', 'secret');
    fireEvent.submit(getForm('Log in'));

    expect(await screen.findByText('Logging in')).toBeTruthy();
    resolveSignIn({ data: {} });

    await waitFor(() => expect(mocks.router.replace).toHaveBeenCalledWith('/dashboard'));
    expect(mocks.signInEmail).toHaveBeenCalledWith({
      email: 'user@example.com',
      password: 'secret',
    });
    expect(mocks.router.refresh).toHaveBeenCalled();
    expect(screen.getByLabelText<HTMLInputElement>('Email').value).toBe('');
    expect(screen.getByLabelText<HTMLInputElement>('Password').value).toBe('');
    expect(screen.queryByText('Logging in')).toBeNull();
    expect(screen.getByRole('button', { name: 'Log in' }).hasAttribute('disabled')).toBe(false);
  });

  it('shows the auth error when login fails', async () => {
    mocks.getSession.mockResolvedValue({ data: null });
    mocks.signInEmail.mockRejectedValue({ error: { code: 'INVALID_EMAIL_OR_PASSWORD' } });
    render(<AuthForm mode="login" />);

    fillCredentials('user@example.com', 'wrong');
    fireEvent.submit(getForm('Log in'));

    expect(await screen.findByText('Incorrect email or password.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Log in' })).toBeTruthy();
    expect(mocks.router.replace).not.toHaveBeenCalled();
  });

  it('signs up and redirects to the dashboard', async () => {
    mocks.getSession.mockResolvedValue({ data: null });
    mocks.signUpEmail.mockResolvedValue({ data: {} });
    render(<AuthForm mode="sign-up" />);

    fillCredentials('new@example.com', 'password1');
    fireEvent.submit(getForm('Sign up'));

    await waitFor(() => expect(mocks.router.replace).toHaveBeenCalledWith('/dashboard'));
    expect(mocks.signUpEmail).toHaveBeenCalledWith({
      email: 'new@example.com',
      password: 'password1',
      name: 'new',
    });
  });
});

describe('SignOutButton interactions', () => {
  it('signs out and redirects to login with a full page load', async () => {
    let resolveSignOut: (value: unknown) => void = () => undefined;
    mocks.signOut.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSignOut = resolve;
        }),
    );
    render(<SignOutButton />);

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(await screen.findByText('Signing out')).toBeTruthy();
    resolveSignOut({ data: {} });

    await waitFor(() => expect(mocks.redirectToLogin).toHaveBeenCalledOnce());
    expect(mocks.router.replace).not.toHaveBeenCalled();
  });

  it('shows an error when sign out fails', async () => {
    mocks.signOut.mockRejectedValue(new Error('failed'));
    render(<SignOutButton />);

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(await screen.findByText('Could not sign out. Try again.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy();
    expect(mocks.redirectToLogin).not.toHaveBeenCalled();
  });
});

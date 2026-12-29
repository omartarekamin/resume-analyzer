import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
const authClient = vi.hoisted(() => ({
  getSession: vi.fn(async () => ({ data: null })),
  signIn: { email: vi.fn() },
  signUp: { email: vi.fn() },
  signOut: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('@/lib/auth/client', () => ({ authClient }));

describe('AuthForm', () => {
  it('renders the login form', async () => {
    const { AuthForm } = await import('./auth-form');
    const html = renderToStaticMarkup(<AuthForm mode="login" />);

    expect(html).toContain('Welcome');
    expect(html).toContain('Log in');
    expect(html).toContain('Create an account');
    expect(html).toContain('name="email"');
    expect(html).toContain('name="password"');
  });

  it('renders the sign-up form', async () => {
    const { AuthForm } = await import('./auth-form');
    const html = renderToStaticMarkup(<AuthForm mode="sign-up" />);

    expect(html).toContain('Create your account');
    expect(html).toContain('Sign up');
    expect(html).toContain('Already have an account?');
  });

  it('renders the sign-out button', async () => {
    const { SignOutButton } = await import('./sign-out-button');
    const html = renderToStaticMarkup(<SignOutButton />);

    expect(html).toContain('Sign out');
  });
});

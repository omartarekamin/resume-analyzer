import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
const getSession = vi.hoisted(() =>
  vi.fn(async () => ({
    data: { session: { token: 'token' }, user: { email: 'user@example.com' } },
  })),
);

vi.mock('next/font/google', () => ({
  Instrument_Sans: () => ({ variable: '--font-instrument-sans' }),
  Instrument_Serif: () => ({ variable: '--font-instrument-serif' }),
  JetBrains_Mono: () => ({ variable: '--font-jetbrains-mono' }),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  redirect: vi.fn(),
}));
vi.mock('@/lib/auth/server', () => ({ auth: { getSession } }));
vi.mock('@/lib/auth/client', () => ({
  authClient: {
    getSession,
    signIn: { email: vi.fn() },
    signUp: { email: vi.fn() },
    signOut: vi.fn(),
  },
}));

describe('pages', () => {
  it('renders the root layout', async () => {
    const { default: RootLayout, metadata } = await import('./layout');
    const html = renderToStaticMarkup(
      <RootLayout params={Promise.resolve({})}>
        <main>Content</main>
      </RootLayout>,
    );

    expect(metadata.title).toBe('Resume Analyzer');
    expect(html).toContain('lang="en"');
    expect(html).toContain('--font-instrument-sans');
    expect(html).toContain('Content');
  });

  it('renders the login page', async () => {
    const { default: LoginPage, metadata } = await import('./login/page');
    const html = renderToStaticMarkup(<LoginPage />);

    expect(metadata.title).toBe('Log in | Resume Analyzer');
    expect(html).toContain('Welcome');
  });

  it('renders the sign-up page', async () => {
    const { default: SignUpPage, metadata } = await import('./sign-up/page');
    const html = renderToStaticMarkup(<SignUpPage />);

    expect(metadata.title).toBe('Sign up | Resume Analyzer');
    expect(html).toContain('Create your account');
  });

  it('renders the home page with a loading fallback', async () => {
    const { default: Home } = await import('./page');
    const html = renderToStaticMarkup(<Home />);

    expect(html).toContain('Loading');
  });

  it('renders the dashboard page with a loading fallback', async () => {
    const { default: DashboardPage, metadata } = await import('./dashboard/page');
    const html = renderToStaticMarkup(<DashboardPage />);

    expect(metadata.title).toBe('Dashboard | Resume Analyzer');
    expect(html).toContain('Loading');
  });
});

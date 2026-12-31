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
  usePathname: () => '/dashboard',
  useSearchParams: () => new URLSearchParams(),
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
      <RootLayout>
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
    const html = renderToStaticMarkup(<DashboardPage searchParams={Promise.resolve({})} />);

    expect(metadata.title).toBe('Dashboard | Resume Analyzer');
    expect(html).toContain('Loading');
  });

  it('renders the account page with a loading fallback', async () => {
    const { default: AccountPage, metadata } = await import('./account/page');
    const html = renderToStaticMarkup(<AccountPage />);

    expect(metadata.title).toBe('Account | Resume Analyzer');
    expect(html).toContain('Loading account');
  });

  it('renders the submission review page with a loading fallback', async () => {
    const { default: SubmissionPage, metadata } = await import('./submissions/[id]/page');
    const html = renderToStaticMarkup(
      <SubmissionPage
        params={Promise.resolve({ id: 'submission-1' })}
        searchParams={Promise.resolve({})}
      />,
    );

    expect(metadata.title).toBe('Resume review | Resume Analyzer');
    expect(html).toContain('Loading review');
  });

  it('renders the new analysis page with a loading fallback', async () => {
    const { default: NewAnalysisPage, metadata } = await import('./submissions/new/page');
    const html = renderToStaticMarkup(<NewAnalysisPage />);

    expect(metadata.title).toBe('New analysis | Resume Analyzer');
    expect(html).toContain('Loading new analysis');
  });

  it('provides loading.tsx and error.tsx for every page', async () => {
    const reset = vi.fn();
    const loadingPages = [
      { module: await import('./loading'), text: 'Loading' },
      { module: await import('./dashboard/loading'), text: 'Loading submissions' },
      { module: await import('./account/loading'), text: 'Loading account' },
      { module: await import('./submissions/[id]/loading'), text: 'Loading review' },
      { module: await import('./submissions/new/loading'), text: 'Loading new analysis' },
      { module: await import('./login/loading'), text: 'Loading' },
      { module: await import('./sign-up/loading'), text: 'Loading' },
    ];

    for (const { module, text } of loadingPages) {
      expect(renderToStaticMarkup(module.default())).toContain(text);
    }

    const errorPages = [
      { module: await import('./error'), text: 'Something went wrong' },
      { module: await import('./dashboard/error'), text: 'Could not load your dashboard' },
      { module: await import('./account/error'), text: 'Could not load your account' },
      { module: await import('./submissions/[id]/error'), text: 'Could not load this review' },
      { module: await import('./submissions/new/error'), text: 'new analysis page' },
      { module: await import('./login/error'), text: 'login page' },
      { module: await import('./sign-up/error'), text: 'sign-up page' },
    ];

    for (const { module, text } of errorPages) {
      const html = renderToStaticMarkup(module.default({ error: new Error('boom'), reset }));
      expect(html).toContain(text);
      expect(html).toContain('Try again');
    }
  });
});

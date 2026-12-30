// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Pagination, SubmissionListItem, SubmissionsListResponse } from '@/lib/schemas';

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  refresh: vi.fn(),
  searchParams: new URLSearchParams(),
  useTransition: vi.fn(),
  startTransition: vi.fn((callback: () => void) => callback()),
}));

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  return { ...actual, useTransition: () => mocks.useTransition() };
});

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }),
  usePathname: () => '/dashboard',
  useSearchParams: () => mocks.searchParams,
}));

import { AppHeader } from '@/components/app-header';
import { DashboardLoading } from './dashboard-loading';
import { DashboardView } from './dashboard-view';
import { SubmissionCard } from './submission-card';

function makeItem(overrides: Partial<SubmissionListItem> = {}): SubmissionListItem {
  return {
    id: 'submission-1',
    companyName: 'Northwind Labs',
    jobTitle: 'Senior Frontend Engineer',
    fileName: 'jordan-lee-resume.pdf',
    fileSize: 253952,
    mimeType: 'application/pdf',
    status: 'complete',
    overallScore: 84,
    atsScore: 80,
    createdAt: '2026-12-29T10:00:00.000Z',
    updatedAt: '2026-12-29T10:01:00.000Z',
    ...overrides,
  };
}

function makeResult(
  items: SubmissionListItem[],
  pagination: Pagination = { page: 1, limit: 20, total: items.length, totalPages: 1 },
): SubmissionsListResponse {
  return { data: { items, pagination } };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.searchParams = new URLSearchParams();
  mocks.useTransition.mockReturnValue([false, mocks.startTransition]);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('DashboardView', () => {
  it('shows an error and refreshes the server data on retry', () => {
    render(
      <DashboardView result={null} error="Too many requests. Try again later." q="" page={1} />,
    );

    expect(screen.getByText('Too many requests. Try again later.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it('shows the empty state with a new-analysis link', () => {
    render(
      <DashboardView
        result={makeResult([], { page: 1, limit: 20, total: 0, totalPages: 0 })}
        error={null}
        q=""
        page={1}
      />,
    );

    expect(
      screen.getByText(
        'Upload your first resume and paste a job description to get specific feedback for the role.',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: /New analysis/i }).getAttribute('href')).toBe(
      '/submissions/new',
    );
    expect(screen.queryByLabelText('Search by company or job title')).toBeNull();
  });

  it('shows the no-search-results state and clears the search', () => {
    mocks.searchParams = new URLSearchParams('q=zzz');
    render(
      <DashboardView
        result={makeResult([], { page: 1, limit: 20, total: 0, totalPages: 0 })}
        error={null}
        q="zzz"
        page={1}
      />,
    );

    expect(screen.getByText('No submissions match your search.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(mocks.replace).toHaveBeenCalledWith('/dashboard', { scroll: false });
  });

  it('renders cards, score rings and pagination controls', () => {
    mocks.searchParams = new URLSearchParams('q=Acme&page=2');
    render(
      <DashboardView
        result={makeResult([makeItem()], { page: 2, limit: 20, total: 21, totalPages: 2 })}
        error={null}
        q="Acme"
        page={2}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Northwind Labs' })).toBeTruthy();
    expect(screen.getByText('Senior Frontend Engineer')).toBeTruthy();
    expect(screen.getByText('Complete')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Overall score: 84 out of 100' })).toBeTruthy();
    expect(screen.getByText('Open review')).toBeTruthy();
    expect(screen.getByText('jordan-lee-resume.pdf')).toBeTruthy();
    expect(screen.getByText('21 results')).toBeTruthy();
    expect(screen.getByText('2 / 2')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Next page' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: 'Previous page' }).hasAttribute('disabled')).toBe(
      false,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(mocks.replace).toHaveBeenCalledWith('/dashboard?q=Acme', { scroll: false });
  });

  it('moves to the next page', () => {
    mocks.searchParams = new URLSearchParams('q=Acme');
    render(
      <DashboardView
        result={makeResult([makeItem()], { page: 1, limit: 20, total: 45, totalPages: 3 })}
        error={null}
        q="Acme"
        page={1}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(mocks.replace).toHaveBeenCalledWith('/dashboard?q=Acme&page=2', { scroll: false });
  });

  it('shows the out-of-range page state and returns to the first page', () => {
    mocks.searchParams = new URLSearchParams('page=3');
    render(
      <DashboardView
        result={makeResult([], { page: 3, limit: 20, total: 45, totalPages: 2 })}
        error={null}
        q=""
        page={3}
      />,
    );

    expect(screen.getByText('No submissions on this page.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back to first page' }));
    expect(mocks.replace).toHaveBeenCalledWith('/dashboard', { scroll: false });
  });

  it('shows a searching loader while the search input awaits the URL update', () => {
    mocks.searchParams = new URLSearchParams('q=Acme');
    render(
      <DashboardView
        result={makeResult([makeItem()], { page: 1, limit: 20, total: 45, totalPages: 3 })}
        error={null}
        q="Acme"
        page={1}
      />,
    );

    fireEvent.change(screen.getByLabelText('Search by company or job title'), {
      target: { value: 'Northwind' },
    });

    expect(screen.getByText('Searching submissions')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Next page' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: 'Previous page' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  it('shows a loading indicator and disables pagination while a page transition is pending', () => {
    mocks.useTransition.mockReturnValue([true, mocks.startTransition]);
    mocks.searchParams = new URLSearchParams('q=Acme');
    render(
      <DashboardView
        result={makeResult([makeItem()], { page: 1, limit: 20, total: 45, totalPages: 3 })}
        error={null}
        q="Acme"
        page={1}
      />,
    );

    expect(screen.getByText('Loading submissions')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Next page' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: 'Previous page' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  it('debounces search text into the URL and resets the page', () => {
    vi.useFakeTimers();
    render(<DashboardView result={makeResult([makeItem()])} error={null} q="" page={1} />);

    fireEvent.change(screen.getByLabelText('Search by company or job title'), {
      target: { value: '  Northwind  ' },
    });

    act(() => {
      vi.advanceTimersByTime(499);
    });
    expect(mocks.replace).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(mocks.replace).toHaveBeenCalledWith('/dashboard?q=Northwind', { scroll: false });
  });

  it('makes one request after a slow burst of keystrokes', () => {
    vi.useFakeTimers();
    render(<DashboardView result={makeResult([makeItem()])} error={null} q="" page={1} />);
    const input = screen.getByLabelText('Search by company or job title');

    for (const value of ['N', 'No', 'Nor', 'Nort', 'North']) {
      fireEvent.change(input, { target: { value } });
      act(() => {
        vi.advanceTimersByTime(400);
      });
      expect(mocks.replace).not.toHaveBeenCalled();
    }

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(mocks.replace).toHaveBeenCalledTimes(1);
    expect(mocks.replace).toHaveBeenCalledWith('/dashboard?q=North', { scroll: false });
  });

  it('syncs the input when the URL search term changes externally', () => {
    const { rerender } = render(
      <DashboardView result={makeResult([makeItem()])} error={null} q="" page={1} />,
    );
    expect(screen.getByLabelText('Search by company or job title')).toHaveProperty('value', '');

    rerender(<DashboardView result={makeResult([makeItem()])} error={null} q="Halcyon" page={1} />);

    expect(screen.getByLabelText('Search by company or job title')).toHaveProperty(
      'value',
      'Halcyon',
    );
  });
});

describe('DashboardLoading', () => {
  it('renders the loading skeleton state', () => {
    const html = renderToStaticMarkup(<DashboardLoading />);

    expect(html).toContain('Loading submissions');
    expect(html).toContain('role="status"');
  });
});

describe('SubmissionCard', () => {
  it('renders every non-complete status with text and action label', () => {
    const pending = renderToStaticMarkup(
      <SubmissionCard submission={makeItem({ id: 'p1', status: 'pending', overallScore: null })} />,
    );
    const analyzing = renderToStaticMarkup(
      <SubmissionCard
        submission={makeItem({ id: 'a1', status: 'analyzing', overallScore: null })}
      />,
    );
    const failed = renderToStaticMarkup(
      <SubmissionCard submission={makeItem({ id: 'f1', status: 'failed', overallScore: null })} />,
    );

    expect(pending).toContain('Pending');
    expect(pending).toContain('Ready to start');
    expect(pending).toContain('Start analysis');
    expect(analyzing).toContain('Analyzing');
    expect(analyzing).toContain('Analyzing your resume');
    expect(analyzing).toContain('View progress');
    expect(failed).toContain('Failed');
    expect(failed).toContain('Analysis failed');
    expect(failed).toContain('Retry analysis');
  });

  it('renders a complete submission with a score ring and review link', () => {
    const html = renderToStaticMarkup(<SubmissionCard submission={makeItem()} />);

    expect(html).toContain('href="/submissions/submission-1"');
    expect(html).toContain('aria-label="Overall score: 84 out of 100"');
    expect(html).toContain('Complete');
    expect(html).toContain('Open review');
    expect(html).toContain('29 Dec 2026');
    expect(html).toContain('248 KB');
  });

  it('renders a complete submission without a score as a state panel fallback', () => {
    const html = renderToStaticMarkup(
      <SubmissionCard submission={makeItem({ overallScore: null })} />,
    );

    expect(html).toContain('Complete');
    expect(html).toContain('Open review');
    expect(html).not.toContain('Overall score');
  });
});

describe('AppHeader', () => {
  it('renders navigation, the new-analysis actions and avatar initials', () => {
    const html = renderToStaticMarkup(<AppHeader userName="Omar Tarek" />);

    expect(html).toContain('Resume Analyzer');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('href="/submissions/new"');
    expect(html).toContain('href="/account"');
    expect(html).toContain('Signed in as Omar Tarek');
    expect(html).toContain('>OT<');
  });

  it('marks the active navigation section', () => {
    const html = renderToStaticMarkup(<AppHeader userName="Omar Tarek" active="account" />);

    expect(html).toMatch(/aria-current="page"[^>]*href="\/account"/);
    expect(html).not.toMatch(/aria-current="page"[^>]*href="\/dashboard"/);
  });
});

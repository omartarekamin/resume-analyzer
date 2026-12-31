// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CompleteSubmission } from './types';
import type { SubmissionDetail } from '@/lib/schemas';

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  getAccessToken: vi.fn(),
  deleteSubmission: vi.fn(),
  redirectToLogin: vi.fn(),
  getSubmissionFile: vi.fn(),
  replaceState: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));

vi.mock('@/lib/auth/token', () => ({
  getAccessToken: mocks.getAccessToken,
}));

vi.mock('@/lib/auth/navigation', () => ({
  redirectToLogin: mocks.redirectToLogin,
}));

vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>();
  return {
    ...actual,
    getSubmissionFile: mocks.getSubmissionFile,
    deleteSubmission: mocks.deleteSubmission,
  };
});

import { ApiError } from '@/lib/api-client';
import { DeleteSubmissionDialog } from './delete-submission-dialog';
import { ResultsLoading } from './results-loading';
import { ResultsView } from './results-view';
import { getScoreMessage, getTipSummary } from './score-groups';
import { SubmissionStateView } from './submission-state-view';

const COMPLETE: CompleteSubmission = {
  id: 'submission-1',
  companyName: 'Northwind Labs',
  jobTitle: 'Senior Frontend Engineer',
  jobDescription: 'Full job description',
  fileName: 'jordan-lee-resume.pdf',
  fileSize: 253952,
  mimeType: 'application/pdf',
  status: 'complete',
  failureCode: null,
  analyzingStartedAt: null,
  createdAt: '2026-12-29T10:00:00.000Z',
  updatedAt: '2026-12-29T10:01:00.000Z',
  feedback: {
    overallScore: 84,
    ATS: {
      score: 88,
      tips: [
        { type: 'good', tip: 'Clear section headings make screening easy.' },
        { type: 'improve', tip: 'Add Docker where you have real experience.' },
        { type: 'good', tip: 'Simple single-column layout stays readable.' },
      ],
    },
    toneAndStyle: {
      score: 81,
      tips: [
        { type: 'good', tip: 'Direct, active language keeps bullets focused.' },
        { type: 'improve', tip: 'Replace phrases like responsible for with results.' },
        { type: 'good', tip: 'The summary avoids jargon and filler phrases.' },
      ],
    },
    content: {
      score: 79,
      tips: [
        { type: 'good', tip: 'Projects show relevant React and TypeScript work.' },
        { type: 'improve', tip: 'Add measurable outcomes where you have real numbers.' },
        { type: 'good', tip: 'Experience bullets connect directly to the target role.' },
      ],
    },
    structure: {
      score: 86,
      tips: [
        { type: 'good', tip: 'Clear order: summary, experience, skills, projects.' },
        { type: 'improve', tip: 'Move the most relevant project above older roles.' },
        { type: 'good', tip: 'Each role uses the same title, company and date pattern.' },
      ],
    },
    skills: {
      score: 83,
      tips: [
        { type: 'good', tip: 'React, TypeScript and Next.js match the core stack.' },
        { type: 'improve', tip: 'Show testing and accessibility tools in a dedicated line.' },
        { type: 'good', tip: 'Skills are grouped clearly by practice and tool.' },
      ],
    },
  },
  keywords: {
    matched: ['React', 'TypeScript', 'Next.js'],
    missing: ['Docker', 'GraphQL'],
  },
  exampleRewrites: [
    {
      original: 'Worked on the design system and fixed UI bugs.',
      improved:
        'Built [component] for the design system using [tool], reducing [metric] by [number]%.',
      note: 'Use a real result from your experience.',
    },
  ],
};

const PENDING: SubmissionDetail = {
  ...COMPLETE,
  status: 'pending',
  feedback: null,
  keywords: null,
  exampleRewrites: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getAccessToken.mockResolvedValue('jwt-token');
  mocks.getSubmissionFile.mockReturnValue(new Promise(() => {}));
  mocks.deleteSubmission.mockResolvedValue({ data: { id: 'submission-1' } });
  vi.spyOn(window.history, 'replaceState').mockImplementation(mocks.replaceState);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ResultsView overview', () => {
  it('renders the overview with scores, ATS tips, keywords and disclaimer', () => {
    render(<ResultsView submission={COMPLETE} initialView="overview" />);

    expect(screen.getByRole('heading', { name: 'Northwind Labs' })).toBeTruthy();
    expect(screen.getByText(/Senior Frontend Engineer/)).toBeTruthy();
    expect(screen.getByText('Complete')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Overall score: 84 out of 100' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Your resume score' })).toBeTruthy();
    expect(screen.getByText('3 tips per group')).toBeTruthy();
    expect(screen.getAllByText('Tone & Style').length).toBeGreaterThan(0);
    expect(screen.getByText('Clear section headings make screening easy.')).toBeTruthy();
    expect(screen.getByText('Docker')).toBeTruthy();
    expect(
      screen.getByText(
        "Scores are guidance only. This does not reproduce any employer's ATS and does not guarantee interviews.",
      ),
    ).toBeTruthy();
    expect(screen.getByText('Loading resume preview')).toBeTruthy();

    const allFeedback = screen.getByRole('link', { name: /All feedback/i });
    expect(allFeedback.getAttribute('href')).toBe('/submissions/submission-1?view=feedback');
  });

  it('switches to feedback details and updates the URL without refetching', () => {
    render(<ResultsView submission={COMPLETE} initialView="overview" />);

    fireEvent.click(screen.getByRole('link', { name: /All feedback/i }));

    expect(
      screen.getByRole('heading', { level: 1, name: /What works and what to improve/i }),
    ).toBeTruthy();
    expect(mocks.replaceState).toHaveBeenCalledWith(
      window.history.state,
      '',
      '/submissions/submission-1?view=feedback',
    );
  });
});

describe('ResultsView feedback details', () => {
  it('renders every score group, keywords, example rewrites and sidebar links', () => {
    render(<ResultsView submission={COMPLETE} initialView="feedback" />);

    expect(screen.getByText('Feedback details')).toBeTruthy();
    expect(
      screen.getByRole('heading', { level: 1, name: /What works and what to improve/i }),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'ATS readiness' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Tone & Style' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Content' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Structure' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Skills' })).toBeTruthy();
    expect(screen.getByText('Replace phrases like responsible for with results.')).toBeTruthy();
    expect(screen.getByText('Move the most relevant project above older roles.')).toBeTruthy();
    expect(
      screen.getByText('Show testing and accessibility tools in a dedicated line.'),
    ).toBeTruthy();
    expect(screen.getAllByText('React').length).toBeGreaterThan(1);
    expect(screen.getAllByText('Docker').length).toBeGreaterThan(0);
    expect(screen.getByText('Example rewrite')).toBeTruthy();
    expect(screen.getByText('Worked on the design system and fixed UI bugs.')).toBeTruthy();
    expect(screen.getByText('Use a real result from your experience.')).toBeTruthy();
    expect(screen.getByRole('link', { name: /ATS readiness/i }).getAttribute('href')).toBe(
      '#ats-readiness',
    );

    const backLink = screen.getByRole('link', { name: /Back to overview/i });
    expect(backLink.getAttribute('href')).toBe('/submissions/submission-1?view=overview');
    fireEvent.click(backLink);
    expect(screen.getByRole('heading', { name: 'Northwind Labs' })).toBeTruthy();
    expect(mocks.replaceState).toHaveBeenCalledWith(
      window.history.state,
      '',
      '/submissions/submission-1?view=overview',
    );
  });

  it('renders empty keyword and rewrite states', () => {
    const emptySubmission: CompleteSubmission = {
      ...COMPLETE,
      keywords: { matched: [], missing: [] },
      exampleRewrites: [],
    };
    render(<ResultsView submission={emptySubmission} initialView="feedback" />);

    expect(screen.getByText('No matched keywords.')).toBeTruthy();
    expect(screen.getByText('No missing keywords.')).toBeTruthy();
    expect(screen.getByText('Example rewrites')).toBeTruthy();
    expect(screen.getByText('No example rewrites for this analysis.')).toBeTruthy();
  });
});

describe('score helpers', () => {
  it('summarizes equal and uneven tip counts', () => {
    expect(getTipSummary(COMPLETE.feedback)).toBe('3 tips per group');
    expect(
      getTipSummary({
        ...COMPLETE.feedback,
        skills: { score: 80, tips: [{ type: 'good', tip: 'One tip.' }] },
      }),
    ).toBe('13 tips');
  });

  it('chooses a score message for every range', () => {
    expect(getScoreMessage(90)).toContain('Strong match');
    expect(getScoreMessage(75)).toContain('A strong foundation');
    expect(getScoreMessage(55)).toContain('A workable foundation');
    expect(getScoreMessage(30)).toContain('Several gaps');
  });
});

describe('DeleteSubmissionDialog', () => {
  it('confirms and deletes the submission, then returns to the dashboard', async () => {
    render(<DeleteSubmissionDialog submissionId="submission-1" companyName="Northwind Labs" />);

    fireEvent.click(screen.getByRole('button', { name: 'Delete submission' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('Northwind Labs');
    expect(dialog.textContent).toContain('resume file');
    expect(dialog.textContent).toContain('analysis result');

    fireEvent.click(screen.getByRole('button', { name: 'Delete submission permanently' }));

    await waitFor(() => {
      expect(mocks.deleteSubmission).toHaveBeenCalledWith('submission-1', 'jwt-token');
    });
    expect(mocks.push).toHaveBeenCalledWith('/dashboard');
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it('shows an error when deletion fails and clears it on cancel', async () => {
    mocks.deleteSubmission.mockRejectedValue(
      new ApiError(500, 'INTERNAL_ERROR', 'Could not delete the submission. Try again.'),
    );
    render(<DeleteSubmissionDialog submissionId="submission-1" companyName="Northwind Labs" />);

    fireEvent.click(screen.getByRole('button', { name: 'Delete submission' }));
    await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: 'Delete submission permanently' }));

    expect(await screen.findByText('Could not delete the submission. Try again.')).toBeTruthy();
    expect(mocks.push).not.toHaveBeenCalled();
    expect(
      screen
        .getByRole('button', { name: 'Delete submission permanently' })
        .hasAttribute('disabled'),
    ).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it('uses a fallback message for unexpected errors and redirects on auth problems', async () => {
    mocks.deleteSubmission.mockRejectedValueOnce(new Error('network down'));
    render(<DeleteSubmissionDialog submissionId="submission-1" companyName="Northwind Labs" />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete submission' }));
    await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: 'Delete submission permanently' }));
    expect(await screen.findByText('Could not delete this submission. Try again.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    cleanup();
    mocks.deleteSubmission.mockRejectedValueOnce(new ApiError(401, 'UNAUTHORIZED', 'Expired.'));
    render(<DeleteSubmissionDialog submissionId="submission-1" companyName="Northwind Labs" />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete submission' }));
    await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: 'Delete submission permanently' }));
    await waitFor(() => expect(mocks.redirectToLogin).toHaveBeenCalledOnce());

    cleanup();
    mocks.getAccessToken.mockResolvedValueOnce(null);
    render(<DeleteSubmissionDialog submissionId="submission-1" companyName="Northwind Labs" />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete submission' }));
    await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: 'Delete submission permanently' }));
    await waitFor(() => expect(mocks.redirectToLogin).toHaveBeenCalledTimes(2));
  });
});

describe('SubmissionStateView and ResultsLoading', () => {
  it('renders non-complete statuses with text and icons', () => {
    const pending = renderToStaticMarkup(<SubmissionStateView submission={PENDING} />);
    const analyzing = renderToStaticMarkup(
      <SubmissionStateView submission={{ ...PENDING, status: 'analyzing' }} />,
    );
    const failed = renderToStaticMarkup(
      <SubmissionStateView submission={{ ...PENDING, status: 'failed', failureCode: 'timeout' }} />,
    );

    expect(pending).toContain('Pending');
    expect(pending).toContain('Ready to start');
    expect(pending).toContain('Back to dashboard');
    expect(analyzing).toContain('Analyzing your resume');
    expect(failed).toContain('Analysis failed');
  });

  it('lets the user delete a failed submission from its state view', async () => {
    render(
      <SubmissionStateView
        submission={{ ...PENDING, status: 'failed', failureCode: 'invalid_output' }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Delete submission' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('Northwind Labs');

    fireEvent.click(screen.getByRole('button', { name: 'Delete submission permanently' }));

    await waitFor(() => {
      expect(mocks.deleteSubmission).toHaveBeenCalledWith('submission-1', 'jwt-token');
    });
    expect(mocks.push).toHaveBeenCalledWith('/dashboard');
  });

  it('does not show a delete action while pending or analyzing', () => {
    const pending = renderToStaticMarkup(<SubmissionStateView submission={PENDING} />);
    const analyzing = renderToStaticMarkup(
      <SubmissionStateView submission={{ ...PENDING, status: 'analyzing' }} />,
    );

    expect(pending).not.toContain('Delete submission');
    expect(analyzing).not.toContain('Delete submission');
  });

  it('renders the loading skeleton state', () => {
    const html = renderToStaticMarkup(<ResultsLoading />);

    expect(html).toContain('Loading review');
    expect(html).toContain('role="status"');
  });
});

// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getAccessToken: vi.fn(),
  getSubmissionFile: vi.fn(),
  redirectToLogin: vi.fn(),
  renderAsync: vi.fn(),
  createObjectURL: vi.fn(() => 'blob:resume-preview'),
  revokeObjectURL: vi.fn(),
}));

vi.mock('@/lib/auth/token', () => ({
  getAccessToken: mocks.getAccessToken,
}));

vi.mock('@/lib/auth/navigation', () => ({
  redirectToLogin: mocks.redirectToLogin,
}));

vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>();
  return { ...actual, getSubmissionFile: mocks.getSubmissionFile };
});

vi.mock('docx-preview', () => ({ renderAsync: mocks.renderAsync }));

import { ApiError } from '@/lib/api-client';
import { SubmissionPreview } from './submission-preview';

const SUBMISSION = {
  id: 'submission-1',
  fileName: 'jordan-lee-resume.pdf',
  mimeType: 'application/pdf',
};
const DOCX_MIME_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function renderPreview(overrides: Partial<typeof SUBMISSION> = {}) {
  return render(
    <SubmissionPreview
      submission={{ ...SUBMISSION, ...overrides }}
      toneClassName="bg-sea-green/15"
    />,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    writable: true,
    value: mocks.createObjectURL,
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    writable: true,
    value: mocks.revokeObjectURL,
  });
  mocks.getAccessToken.mockResolvedValue('jwt-token');
});

afterEach(() => {
  cleanup();
});

describe('SubmissionPreview', () => {
  it('shows a loading placeholder while the file is being fetched', () => {
    mocks.getAccessToken.mockReturnValue(new Promise(() => {}));
    renderPreview();

    expect(screen.getByText('Loading resume preview')).toBeTruthy();
  });

  it('fetches and renders a PDF in an object URL iframe, then revokes it on unmount', async () => {
    const blob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
    mocks.getSubmissionFile.mockResolvedValue(blob);
    const { container, unmount } = renderPreview();

    await waitFor(() => {
      expect(container.querySelector('iframe')).toBeTruthy();
    });
    expect(mocks.getSubmissionFile).toHaveBeenCalledWith({
      id: 'submission-1',
      token: 'jwt-token',
    });
    expect(mocks.createObjectURL).toHaveBeenCalledWith(blob);
    expect(container.querySelector('iframe')?.getAttribute('src')).toBe(
      'blob:resume-preview#page=1&view=FitH&toolbar=0&navpanes=0&scrollbar=0',
    );

    unmount();
    expect(mocks.revokeObjectURL).toHaveBeenCalledWith('blob:resume-preview');
  });

  it('renders a DOCX preview and strips unsafe content and links', async () => {
    mocks.getSubmissionFile.mockResolvedValue(new Blob(['docx'], { type: DOCX_MIME_TYPE }));
    mocks.renderAsync.mockImplementation(async (_blob: Blob, container: HTMLElement) => {
      container.innerHTML = [
        '<p>Doc content</p>',
        '<script>window.evil = true</script>',
        '<a id="safe" href="https://example.com">Safe</a>',
        '<a id="bad" href="javascript:alert(1)">Bad</a>',
        '<img id="tracker" src="x" onerror="alert(1)" />',
        '<iframe src="https://evil.example"></iframe>',
      ].join('');
    });
    const { container } = renderPreview({ mimeType: DOCX_MIME_TYPE });

    await screen.findByText('Doc content');
    expect(mocks.renderAsync).toHaveBeenCalledWith(
      expect.any(Blob),
      expect.any(HTMLElement),
      undefined,
      expect.objectContaining({ inWrapper: false, ignoreWidth: true }),
    );
    const preview = container.querySelector('.docx-preview-thumbnail');
    expect(preview?.querySelector('script')).toBeNull();
    expect(preview?.querySelector('iframe')).toBeNull();
    expect(preview?.querySelector('#tracker')?.hasAttribute('onerror')).toBe(false);
    expect(preview?.querySelector('#safe')?.getAttribute('href')).toBe('https://example.com');
    expect(preview?.querySelector('#bad')?.hasAttribute('href')).toBe(false);
  });

  it('shows an unavailable state when the DOCX renderer fails', async () => {
    mocks.getSubmissionFile.mockResolvedValue(new Blob(['docx'], { type: DOCX_MIME_TYPE }));
    mocks.renderAsync.mockRejectedValue(new Error('broken document'));
    renderPreview({ mimeType: DOCX_MIME_TYPE });

    await screen.findByText('Preview unavailable');
  });

  it('shows an unavailable state for API failures and unknown file types', async () => {
    mocks.getSubmissionFile.mockRejectedValue(
      new ApiError(500, 'INTERNAL_ERROR', 'Could not load the resume file. Try again.'),
    );
    const { unmount } = renderPreview();
    await screen.findByText('Preview unavailable');
    unmount();

    mocks.getSubmissionFile.mockResolvedValue(new Blob(['file'], { type: 'text/plain' }));
    renderPreview({ mimeType: 'text/plain' });
    await screen.findByText('Preview unavailable');
  });

  it('redirects to login when the access token is missing or expires', async () => {
    mocks.getAccessToken.mockResolvedValueOnce(null);
    const { unmount } = renderPreview();
    await waitFor(() => {
      expect(mocks.redirectToLogin).toHaveBeenCalledOnce();
    });
    unmount();

    mocks.getAccessToken.mockResolvedValue('expired');
    mocks.getSubmissionFile.mockRejectedValue(new ApiError(401, 'UNAUTHORIZED', 'Log in again.'));
    renderPreview();
    await waitFor(() => {
      expect(mocks.redirectToLogin).toHaveBeenCalledTimes(2);
    });
  });
});

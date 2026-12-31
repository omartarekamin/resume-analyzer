// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NewAnalysisLoading } from './new-analysis-loading';
import { NewAnalysisView } from './new-analysis-view';
import { MAX_RESUME_BYTES, validateNewAnalysis, validateResumeFile } from '../validation';

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  getAccessToken: vi.fn(),
  redirectToLogin: vi.fn(),
  createSubmission: vi.fn(),
  analyzeSubmission: vi.fn(),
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
    createSubmission: mocks.createSubmission,
    analyzeSubmission: mocks.analyzeSubmission,
  };
});

import { ApiError } from '@/lib/api-client';

const JOB_DESCRIPTION =
  'Northwind Labs is hiring a Senior Frontend Engineer to build accessible design systems.';

function makeResume(
  name = 'jordan-lee-resume.pdf',
  type = 'application/pdf',
  size = 253_952,
): File {
  const file = new File(['%PDF-1.4'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function fillValidFields() {
  fireEvent.change(screen.getByLabelText('Company Name'), {
    target: { value: '  Northwind Labs  ' },
  });
  fireEvent.change(screen.getByLabelText('Job Title'), {
    target: { value: '  Senior Frontend Engineer  ' },
  });
  fireEvent.change(screen.getByLabelText('Job Description'), {
    target: { value: `  ${JOB_DESCRIPTION}  ` },
  });
}

async function chooseFile(file: File) {
  const input = screen.getByLabelText('Upload resume');
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  fireEvent.change(input);
  await screen.findByText(file.name);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getAccessToken.mockResolvedValue('jwt-token');
  mocks.createSubmission.mockResolvedValue({ data: { id: 'submission-1' } });
  mocks.analyzeSubmission.mockResolvedValue({ data: { id: 'submission-1' } });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('NewAnalysisView', () => {
  it('renders the mock heading, form fields and upload area', () => {
    render(<NewAnalysisView />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Smart feedback for your dream job.' }),
    ).toBeTruthy();
    expect(
      screen.getByText('Drop your resume for an ATS score and improvement tips.'),
    ).toBeTruthy();
    expect(screen.getByLabelText('Company Name')).toBeTruthy();
    expect(screen.getByLabelText('Job Title')).toBeTruthy();
    expect(screen.getByLabelText('Job Description')).toBeTruthy();
    expect(screen.getByText('Click to upload or drag and drop')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Upload Resume' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Analyze resume' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
  });

  it('shows validation errors without calling the API', async () => {
    render(<NewAnalysisView />);

    fireEvent.click(screen.getByRole('button', { name: 'Analyze resume' }));

    expect(await screen.findByText('Enter the company name.')).toBeTruthy();
    expect(screen.getByText('Enter the job title.')).toBeTruthy();
    expect(screen.getByText('Enter the job description.')).toBeTruthy();
    expect(screen.getByText('Choose a PDF or .docx resume.')).toBeTruthy();
    expect(mocks.createSubmission).not.toHaveBeenCalled();
  });

  it('shows a short job description error and clears it when edited', async () => {
    render(<NewAnalysisView />);
    fillValidFields();
    fireEvent.change(screen.getByLabelText('Job Description'), { target: { value: 'Too short' } });
    await chooseFile(makeResume());

    fireEvent.click(screen.getByRole('button', { name: 'Analyze resume' }));

    expect(await screen.findByText('Job description must be at least 20 characters.')).toBeTruthy();
    expect(mocks.createSubmission).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Job Description'), {
      target: { value: JOB_DESCRIPTION },
    });
    expect(screen.queryByText('Job description must be at least 20 characters.')).toBeNull();
  });

  it('shows the selected file chip, replaces and removes the file', async () => {
    render(<NewAnalysisView />);
    const file = makeResume();

    await chooseFile(file);

    expect(screen.getByText('jordan-lee-resume.pdf')).toBeTruthy();
    expect(screen.getByText('248 KB')).toBeTruthy();

    const clickSpy = vi
      .spyOn(HTMLInputElement.prototype, 'click')
      .mockImplementation(() => undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Replace' }));
    expect(clickSpy).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(screen.queryByText('jordan-lee-resume.pdf')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
  });

  it('shows clear errors for a wrong file type and an oversized file', async () => {
    render(<NewAnalysisView />);
    const input = screen.getByLabelText('Upload resume');

    Object.defineProperty(input, 'files', {
      value: [new File(['hello'], 'notes.txt', { type: 'text/plain' })],
      configurable: true,
    });
    fireEvent.change(input);
    expect(await screen.findByText('Upload a PDF or .docx resume.')).toBeTruthy();

    Object.defineProperty(input, 'files', {
      value: [makeResume('huge.pdf', 'application/pdf', MAX_RESUME_BYTES + 1)],
      configurable: true,
    });
    fireEvent.change(input);
    expect(await screen.findByText('Resume must be 20 MB or smaller.')).toBeTruthy();
  });

  it('uploads the resume, shows analyzing state and navigates on success', async () => {
    const create = deferred<{ data: { id: string } }>();
    const analyze = deferred<{ data: { id: string } }>();
    mocks.createSubmission.mockReturnValue(create.promise);
    mocks.analyzeSubmission.mockReturnValue(analyze.promise);

    render(<NewAnalysisView />);
    fillValidFields();
    const file = makeResume();
    await chooseFile(file);

    fireEvent.click(screen.getByRole('button', { name: 'Analyze resume' }));

    expect(await screen.findByRole('button', { name: 'Uploading resume' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(screen.getByLabelText('Company Name')).toHaveProperty('disabled', true);
    expect(mocks.createSubmission).toHaveBeenCalledWith({
      token: 'jwt-token',
      companyName: 'Northwind Labs',
      jobTitle: 'Senior Frontend Engineer',
      jobDescription: JOB_DESCRIPTION,
      resume: file,
    });

    await act(async () => {
      create.resolve({ data: { id: 'submission-42' } });
    });

    expect(await screen.findByText('Analyzing your resume')).toBeTruthy();
    expect(screen.getByText('This can take up to a minute.')).toBeTruthy();
    expect(screen.queryByLabelText('Company Name')).toBeNull();
    expect(mocks.analyzeSubmission).toHaveBeenCalledWith('submission-42', 'jwt-token');

    await act(async () => {
      analyze.resolve({ data: { id: 'submission-42' } });
    });

    await waitFor(() => {
      expect(mocks.push).toHaveBeenCalledWith('/submissions/submission-42');
    });
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it('keeps entered values and shows the API error when creation fails', async () => {
    mocks.createSubmission.mockRejectedValue(
      new ApiError(422, 'UNREADABLE_RESUME', 'No readable text was found in this PDF.'),
    );

    render(<NewAnalysisView />);
    fillValidFields();
    await chooseFile(makeResume());

    fireEvent.click(screen.getByRole('button', { name: 'Analyze resume' }));

    expect(await screen.findByText('No readable text was found in this PDF.')).toBeTruthy();
    expect(screen.getByLabelText('Company Name')).toHaveProperty('value', '  Northwind Labs  ');
    expect(screen.getByText('jordan-lee-resume.pdf')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Analyze resume' })).toHaveProperty(
      'disabled',
      false,
    );
    expect(mocks.analyzeSubmission).not.toHaveBeenCalled();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it('uses a fallback message for unexpected creation errors and redirects on auth failures', async () => {
    mocks.createSubmission.mockRejectedValueOnce(new Error('network down'));

    render(<NewAnalysisView />);
    fillValidFields();
    await chooseFile(makeResume());
    fireEvent.click(screen.getByRole('button', { name: 'Analyze resume' }));
    expect(await screen.findByText('Could not start the analysis. Try again.')).toBeTruthy();

    cleanup();
    mocks.createSubmission.mockRejectedValueOnce(new ApiError(401, 'UNAUTHORIZED', 'Expired.'));
    render(<NewAnalysisView />);
    fillValidFields();
    await chooseFile(makeResume());
    fireEvent.click(screen.getByRole('button', { name: 'Analyze resume' }));
    await waitFor(() => expect(mocks.redirectToLogin).toHaveBeenCalledOnce());

    cleanup();
    mocks.getAccessToken.mockResolvedValueOnce(null);
    render(<NewAnalysisView />);
    fillValidFields();
    await chooseFile(makeResume());
    fireEvent.click(screen.getByRole('button', { name: 'Analyze resume' }));
    await waitFor(() => expect(mocks.redirectToLogin).toHaveBeenCalledTimes(2));
    expect(mocks.createSubmission).toHaveBeenCalledTimes(2);
  });

  it('navigates to the submission when analysis fails so the retry state is visible', async () => {
    mocks.analyzeSubmission.mockRejectedValue(
      new ApiError(504, 'ANALYSIS_TIMEOUT', 'Analysis took too long.'),
    );

    render(<NewAnalysisView />);
    fillValidFields();
    await chooseFile(makeResume());
    fireEvent.click(screen.getByRole('button', { name: 'Analyze resume' }));

    await waitFor(() => {
      expect(mocks.push).toHaveBeenCalledWith('/submissions/submission-1');
    });
    expect(mocks.refresh).toHaveBeenCalledOnce();
    expect(screen.queryByText('Analyzing your resume')).toBeNull();
    expect(screen.getByLabelText('Company Name')).toHaveProperty('value', '');
    expect(screen.queryByText('jordan-lee-resume.pdf')).toBeNull();
  });

  it('redirects to login when analysis returns unauthorized', async () => {
    mocks.analyzeSubmission.mockRejectedValue(new ApiError(401, 'UNAUTHORIZED', 'Expired.'));

    render(<NewAnalysisView />);
    fillValidFields();
    await chooseFile(makeResume());
    fireEvent.click(screen.getByRole('button', { name: 'Analyze resume' }));

    await waitFor(() => expect(mocks.redirectToLogin).toHaveBeenCalledOnce());
    expect(mocks.push).not.toHaveBeenCalled();
  });
});

describe('new analysis validation', () => {
  it('trims valid fields and returns the resume', () => {
    const resume = makeResume();
    const result = validateNewAnalysis(
      {
        companyName: '  Northwind Labs  ',
        jobTitle: '  Senior Frontend Engineer  ',
        jobDescription: `  ${JOB_DESCRIPTION}  `,
      },
      resume,
    );

    expect(result).toEqual({
      success: true,
      data: {
        companyName: 'Northwind Labs',
        jobTitle: 'Senior Frontend Engineer',
        jobDescription: JOB_DESCRIPTION,
        resume,
      },
    });
  });

  it('reports maximum length errors for every field', () => {
    const result = validateNewAnalysis(
      {
        companyName: 'a'.repeat(121),
        jobTitle: 'b'.repeat(121),
        jobDescription: 'c'.repeat(20_001),
      },
      makeResume(),
    );

    expect(result).toEqual({
      success: false,
      fieldErrors: {
        companyName: 'Company name must be 120 characters or fewer.',
        jobTitle: 'Job title must be 120 characters or fewer.',
        jobDescription: 'Job description must be 20,000 characters or fewer.',
      },
    });
  });

  it('validates resume presence, extension and size', () => {
    expect(validateResumeFile(null)).toBe('Choose a PDF or .docx resume.');
    expect(validateResumeFile(makeResume('resume.doc', 'application/msword'))).toBe(
      'Upload a PDF or .docx resume.',
    );
    expect(
      validateResumeFile(makeResume('resume.docx', 'application/octet-stream')),
    ).toBeUndefined();
    expect(validateResumeFile(makeResume('resume.pdf', 'application/pdf', MAX_RESUME_BYTES))).toBe(
      undefined,
    );
    expect(
      validateResumeFile(makeResume('resume.pdf', 'application/pdf', MAX_RESUME_BYTES + 1)),
    ).toBe('Resume must be 20 MB or smaller.');
  });
});

describe('NewAnalysisLoading', () => {
  it('renders the loading skeleton state', () => {
    const html = renderToStaticMarkup(<NewAnalysisLoading />);

    expect(html).toContain('Loading new analysis');
    expect(html).toContain('role="status"');
  });
});

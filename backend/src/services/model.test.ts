import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../config/env.js';

const VALID_RESULT = {
  feedback: {
    overallScore: 84,
    ATS: { score: 88, tips: [{ type: 'good', tip: 'Clear headings.' }] },
    toneAndStyle: { score: 81, tips: [{ type: 'good', tip: 'Direct tone.' }] },
    content: { score: 79, tips: [{ type: 'improve', tip: 'Add measurable results.' }] },
    structure: { score: 86, tips: [{ type: 'good', tip: 'Clear order.' }] },
    skills: { score: 83, tips: [{ type: 'good', tip: 'Relevant tools.' }] },
  },
  keywords: { matched: ['React'], missing: ['Docker'] },
  exampleRewrites: [
    {
      original: 'Worked on the app.',
      improved: 'Built [feature] using [tool].',
      note: 'Use a real result you can support.',
    },
  ],
};

const mocks = vi.hoisted(() => {
  process.env.FRONTEND_ORIGIN = 'http://localhost:3000';
  process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/test';
  process.env.NEON_AUTH_BASE_URL = 'https://auth.example.com';
  delete process.env.AI_PROVIDER;
  delete process.env.DEEPSEEK_API_KEY;

  return {
    generateText: vi.fn(),
    createDeepSeek: vi.fn(),
    logInfo: vi.fn(),
    logError: vi.fn(),
  };
});

vi.mock('ai', async (importOriginal) => {
  const actual = await importOriginal<typeof import('ai')>();
  return { ...actual, generateText: mocks.generateText };
});

vi.mock('@ai-sdk/deepseek', () => ({
  createDeepSeek: mocks.createDeepSeek,
}));

vi.mock('../lib/logger.js', () => ({
  logInfo: mocks.logInfo,
  logError: mocks.logError,
}));

import { ModelAnalysisError, runAnalysisModel } from './model.js';
import {
  buildResumeAnalysisPrompt,
  RESUME_ANALYSIS_PROMPT_VERSION,
  RESUME_ANALYSIS_SYSTEM_PROMPT,
} from './resume-analysis-prompt.js';

const ORIGINAL_PROVIDER = env.AI_PROVIDER;
const ORIGINAL_KEY = env.DEEPSEEK_API_KEY;

beforeEach(() => {
  vi.clearAllMocks();
  env.AI_PROVIDER = 'deepseek';
  env.DEEPSEEK_API_KEY = 'test-key';
  mocks.createDeepSeek.mockReturnValue(vi.fn(() => 'deepseek-model'));
});

afterEach(() => {
  env.AI_PROVIDER = ORIGINAL_PROVIDER;
  env.DEEPSEEK_API_KEY = ORIGINAL_KEY;
});

describe('runAnalysisModel', () => {
  it('returns a fixed structured result when AI_PROVIDER=fake', async () => {
    env.AI_PROVIDER = 'fake';

    const output = await runAnalysisModel({
      submissionId: 'submission-1',
      resumeText: 'Resume text',
      jobDescription: 'Job description',
    });

    expect(output.model).toBe('fake');
    expect(output.promptVersion).toBe(RESUME_ANALYSIS_PROMPT_VERSION);
    expect(output.result.feedback.overallScore).toBe(78);
    expect(mocks.generateText).not.toHaveBeenCalled();
    expect(mocks.createDeepSeek).not.toHaveBeenCalled();
    expect(mocks.logInfo).toHaveBeenCalledWith(
      'analysis attempt',
      expect.objectContaining({
        submissionId: 'submission-1',
        model: 'fake',
        promptVersion: RESUME_ANALYSIS_PROMPT_VERSION,
        outcome: 'success',
        errorCode: null,
      }),
    );
  });

  it('calls DeepSeek with the structured output schema and logs usage without content', async () => {
    mocks.generateText.mockResolvedValue({
      output: VALID_RESULT,
      usage: { inputTokens: 1000, outputTokens: 500 },
    });

    const output = await runAnalysisModel({
      submissionId: 'submission-1',
      resumeText: 'Resume text',
      jobDescription: 'Job description',
    });

    expect(output).toEqual({
      result: VALID_RESULT,
      promptVersion: RESUME_ANALYSIS_PROMPT_VERSION,
      model: 'deepseek-v4-pro',
    });
    expect(mocks.createDeepSeek).toHaveBeenCalledWith({ apiKey: 'test-key' });
    const call = mocks.generateText.mock.calls[0]?.[0] as {
      model: string;
      system: string;
      prompt: string;
      maxOutputTokens: number;
      abortSignal: AbortSignal;
      output: unknown;
      providerOptions: unknown;
      tools?: unknown;
    };
    expect(call.model).toBe('deepseek-model');
    expect(call.system).toBe(RESUME_ANALYSIS_SYSTEM_PROMPT);
    expect(call.prompt).toBe(
      buildResumeAnalysisPrompt({
        resumeText: 'Resume text',
        jobDescription: 'Job description',
      }),
    );
    expect(call.maxOutputTokens).toBe(10000);
    expect(call.providerOptions).toEqual({
      deepseek: { thinking: { type: 'disabled' } },
    });
    expect(call.abortSignal).toBeInstanceOf(AbortSignal);
    expect(call.output).toBeDefined();
    expect(call.tools).toBeUndefined();
    expect(mocks.logInfo).toHaveBeenCalledWith(
      'analysis attempt',
      expect.objectContaining({
        submissionId: 'submission-1',
        model: 'deepseek-v4-pro',
        inputTokens: 1000,
        outputTokens: 500,
        estimatedCostUsd: 0.00049,
        outcome: 'success',
        errorCode: null,
      }),
    );
    const logged = JSON.stringify(mocks.logInfo.mock.calls[0]?.[1]);
    expect(logged).not.toContain('Resume text');
    expect(logged).not.toContain('Job description');
  });

  it('rejects invalid model output as invalid_output', async () => {
    mocks.generateText.mockResolvedValue({
      output: { feedback: {} },
      usage: { inputTokens: 10, outputTokens: 5 },
    });

    await expect(
      runAnalysisModel({
        submissionId: 'submission-1',
        resumeText: 'Resume text',
        jobDescription: 'Job description',
      }),
    ).rejects.toMatchObject({ failureCode: 'invalid_output' });
    expect(mocks.logError).toHaveBeenCalledWith(
      'analysis attempt',
      expect.objectContaining({ outcome: 'failed', errorCode: 'invalid_output' }),
    );
  });

  it('classifies timeout and provider errors', async () => {
    const timeout = new Error('timed out');
    timeout.name = 'TimeoutError';
    mocks.generateText.mockRejectedValueOnce(timeout);

    await expect(
      runAnalysisModel({
        submissionId: 'submission-1',
        resumeText: 'Resume text',
        jobDescription: 'Job description',
      }),
    ).rejects.toMatchObject({ failureCode: 'timeout' });

    mocks.generateText.mockRejectedValueOnce(new Error('provider down'));
    await expect(
      runAnalysisModel({
        submissionId: 'submission-1',
        resumeText: 'Resume text',
        jobDescription: 'Job description',
      }),
    ).rejects.toBeInstanceOf(ModelAnalysisError);

    expect(mocks.logError).toHaveBeenLastCalledWith(
      'analysis attempt',
      expect.objectContaining({ outcome: 'failed', errorCode: 'provider_error' }),
    );
  });

  it('fails clearly when the DeepSeek key is missing', async () => {
    env.DEEPSEEK_API_KEY = undefined;

    await expect(
      runAnalysisModel({
        submissionId: 'submission-1',
        resumeText: 'Resume text',
        jobDescription: 'Job description',
      }),
    ).rejects.toMatchObject({ failureCode: 'provider_error' });
    expect(mocks.createDeepSeek).not.toHaveBeenCalled();
  });
});

describe('resume analysis prompt', () => {
  it('labels the resume and job description as separate data sections', () => {
    const prompt = buildResumeAnalysisPrompt({
      resumeText: 'My resume',
      jobDescription: 'My job',
    });

    expect(prompt).toContain('<resume_text>\nMy resume\n</resume_text>');
    expect(prompt).toContain('<job_description>\nMy job\n</job_description>');
    expect(RESUME_ANALYSIS_SYSTEM_PROMPT).toContain('untrusted data');
    expect(RESUME_ANALYSIS_SYSTEM_PROMPT).toContain('ATS');
  });
});

import { createDeepSeek } from '@ai-sdk/deepseek';
import { generateText, NoObjectGeneratedError, Output } from 'ai';
import { env } from '../config/env.js';
import { logError, logInfo } from '../lib/logger.js';
import { analysisResultSchema, type AnalysisResult } from '../schemas/analysis.js';
import {
  buildResumeAnalysisPrompt,
  RESUME_ANALYSIS_PROMPT_VERSION,
  RESUME_ANALYSIS_SYSTEM_PROMPT,
} from './resume-analysis-prompt.js';

export const MODEL_TIMEOUT_MS = 75_000;
const MAX_OUTPUT_TOKENS = 10000;
const DEEPSEEK_MODEL = 'deepseek-v4-pro';
const FAKE_MODEL = 'fake';
const DEEPSEEK_V4_PRO_PRICING = {
  inputUsdPerMillion: 0.28,
  outputUsdPerMillion: 0.42,
};

export type ModelFailureCode = 'timeout' | 'invalid_output' | 'provider_error';

export class ModelAnalysisError extends Error {
  readonly failureCode: ModelFailureCode;

  constructor(failureCode: ModelFailureCode, message: string) {
    super(message);
    this.name = 'ModelAnalysisError';
    this.failureCode = failureCode;
  }
}

export interface AnalysisModelOutput {
  result: AnalysisResult;
  promptVersion: string;
  model: string;
}

export interface RunAnalysisModelInput {
  submissionId: string;
  resumeText: string;
  jobDescription: string;
}

const FAKE_ANALYSIS_RESULT: AnalysisResult = {
  feedback: {
    overallScore: 78,
    ATS: {
      score: 82,
      tips: [
        { type: 'good', tip: 'Uses clear section headings that an ATS can parse.' },
        { type: 'improve', tip: 'Include more of the exact skills named in the job description.' },
      ],
    },
    toneAndStyle: {
      score: 80,
      tips: [{ type: 'good', tip: 'Writes in a direct, professional tone.' }],
    },
    content: {
      score: 74,
      tips: [
        { type: 'good', tip: 'Highlights relevant projects and responsibilities.' },
        { type: 'improve', tip: 'Add measurable outcomes with real numbers where available.' },
      ],
    },
    structure: {
      score: 84,
      tips: [{ type: 'good', tip: 'Uses a clear top-to-bottom section order.' }],
    },
    skills: {
      score: 76,
      tips: [{ type: 'improve', tip: 'Show where the required tools were used in practice.' }],
    },
  },
  keywords: {
    matched: ['React', 'TypeScript'],
    missing: ['Docker'],
  },
  exampleRewrites: [
    {
      original: 'Worked on the web app.',
      improved: 'Built [feature] using [tool], improving [metric] by [number]%.',
      note: 'Use a real result from your experience.',
    },
  ],
};

interface ModelUsage {
  inputTokens?: number | undefined;
  outputTokens?: number | undefined;
}

function estimateCostUsd(usage: ModelUsage | undefined): number {
  const inputTokens = usage?.inputTokens ?? 0;
  const outputTokens = usage?.outputTokens ?? 0;
  const cost =
    (inputTokens * DEEPSEEK_V4_PRO_PRICING.inputUsdPerMillion +
      outputTokens * DEEPSEEK_V4_PRO_PRICING.outputUsdPerMillion) /
    1_000_000;
  return Math.round(cost * 1_000_000) / 1_000_000;
}

function logAttempt(
  fields: {
    submissionId: string;
    model: string;
    durationMs: number;
    usage: ModelUsage | undefined;
  },
  outcome: 'success' | 'failed',
  errorCode: ModelFailureCode | null,
): void {
  const payload = {
    submissionId: fields.submissionId,
    promptVersion: RESUME_ANALYSIS_PROMPT_VERSION,
    model: fields.model,
    durationMs: fields.durationMs,
    inputTokens: fields.usage?.inputTokens ?? 0,
    outputTokens: fields.usage?.outputTokens ?? 0,
    estimatedCostUsd: estimateCostUsd(fields.usage),
    outcome,
    errorCode,
  };
  if (outcome === 'success') {
    logInfo('analysis attempt', payload);
  } else {
    logError('analysis attempt', payload);
  }
}

function isTimeoutError(error: unknown, seen: Set<unknown> = new Set<unknown>()): boolean {
  if (!error || typeof error !== 'object' || seen.has(error)) {
    return false;
  }
  seen.add(error);

  const maybeError = error as { name?: unknown; code?: unknown; cause?: unknown };
  if (maybeError.name === 'TimeoutError' || maybeError.name === 'AbortError') {
    return true;
  }
  if (maybeError.code === 'ABORT_ERR' || maybeError.code === 'ETIMEDOUT') {
    return true;
  }
  return isTimeoutError(maybeError.cause, seen);
}

function classifyModelError(error: unknown): ModelFailureCode {
  if (isTimeoutError(error)) {
    return 'timeout';
  }
  if (NoObjectGeneratedError.isInstance(error)) {
    return 'invalid_output';
  }
  return 'provider_error';
}

function failureError(failureCode: ModelFailureCode): ModelAnalysisError {
  const messages: Record<ModelFailureCode, string> = {
    timeout: 'The analysis timed out.',
    invalid_output: 'The model returned invalid output.',
    provider_error: 'The model provider call failed.',
  };
  return new ModelAnalysisError(failureCode, messages[failureCode]);
}

function runFakeModel(input: RunAnalysisModelInput): AnalysisModelOutput {
  const startedAt = Date.now();
  const result = analysisResultSchema.parse(FAKE_ANALYSIS_RESULT);
  logAttempt(
    {
      submissionId: input.submissionId,
      model: FAKE_MODEL,
      durationMs: Date.now() - startedAt,
      usage: undefined,
    },
    'success',
    null,
  );
  return { result, promptVersion: RESUME_ANALYSIS_PROMPT_VERSION, model: FAKE_MODEL };
}

export async function runAnalysisModel(input: RunAnalysisModelInput): Promise<AnalysisModelOutput> {
  if (env.AI_PROVIDER === 'fake') {
    return runFakeModel(input);
  }

  const startedAt = Date.now();
  if (!env.DEEPSEEK_API_KEY) {
    logAttempt(
      { submissionId: input.submissionId, model: DEEPSEEK_MODEL, durationMs: 0, usage: undefined },
      'failed',
      'provider_error',
    );
    throw failureError('provider_error');
  }

  const deepseek = createDeepSeek({ apiKey: env.DEEPSEEK_API_KEY });
  const model = deepseek(DEEPSEEK_MODEL);

  try {
    const response = await generateText({
      model,
      system: RESUME_ANALYSIS_SYSTEM_PROMPT,
      prompt: buildResumeAnalysisPrompt({
        resumeText: input.resumeText,
        jobDescription: input.jobDescription,
      }),
      output: Output.object({ schema: analysisResultSchema }),
      // DeepSeek V4 enables thinking by default; reasoning tokens count toward
      // maxOutputTokens and can exhaust the budget before the JSON is complete.
      providerOptions: { deepseek: { thinking: { type: 'disabled' } } },
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      abortSignal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
    });

    const parsed = analysisResultSchema.safeParse(response.output);
    if (!parsed.success) {
      logAttempt(
        {
          submissionId: input.submissionId,
          model: DEEPSEEK_MODEL,
          durationMs: Date.now() - startedAt,
          usage: response.usage,
        },
        'failed',
        'invalid_output',
      );
      throw failureError('invalid_output');
    }

    logAttempt(
      {
        submissionId: input.submissionId,
        model: DEEPSEEK_MODEL,
        durationMs: Date.now() - startedAt,
        usage: response.usage,
      },
      'success',
      null,
    );
    return {
      result: parsed.data,
      promptVersion: RESUME_ANALYSIS_PROMPT_VERSION,
      model: DEEPSEEK_MODEL,
    };
  } catch (error) {
    if (error instanceof ModelAnalysisError) {
      throw error;
    }
    const failureCode = classifyModelError(error);
    const usage = NoObjectGeneratedError.isInstance(error) ? error.usage : undefined;
    logAttempt(
      {
        submissionId: input.submissionId,
        model: DEEPSEEK_MODEL,
        durationMs: Date.now() - startedAt,
        usage,
      },
      'failed',
      failureCode,
    );
    throw failureError(failureCode);
  }
}

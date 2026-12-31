'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AnalysisForm } from './analysis-form';
import {
  validateNewAnalysis,
  type NewAnalysisField,
  type NewAnalysisFieldErrors,
  type NewAnalysisValues,
} from '../validation';
import { Spinner } from '@/components/ui/spinner';
import { ApiError, analyzeSubmission, createSubmission } from '@/lib/api-client';
import { redirectToLogin } from '@/lib/auth/navigation';
import { getAccessToken } from '@/lib/auth/token';

const FALLBACK_ERROR_MESSAGE = 'Could not start the analysis. Try again.';
const EMPTY_VALUES: NewAnalysisValues = {
  companyName: '',
  jobTitle: '',
  jobDescription: '',
};

type SubmitPhase = 'idle' | 'creating' | 'analyzing';

function PageIntro() {
  return (
    <section className="flex flex-col items-center gap-2 px-2 pt-1 text-center sm:pt-4">
      <p className="text-[11px] font-semibold tracking-[0.2em] text-muted-foreground uppercase">
        New analysis
      </p>
      <h1 className="font-heading text-4xl leading-[1.08] font-bold tracking-tight text-foreground sm:text-5xl">
        Smart feedback for your dream job.
      </h1>
      <p className="max-w-xl text-base text-muted-foreground sm:text-lg">
        Drop your resume for an ATS score and improvement tips.
      </p>
    </section>
  );
}

function AnalyzingPanel() {
  return (
    <section
      role="status"
      aria-live="polite"
      className="mx-auto flex w-full max-w-[52.5rem] flex-col items-center gap-3 rounded-3xl bg-card px-6 py-12 text-center shadow-lg shadow-midnight/5"
    >
      <span className="flex size-12 items-center justify-center rounded-2xl bg-marigold/25 text-midnight">
        <Spinner className="size-5" aria-hidden="true" />
      </span>
      <h2 className="font-heading text-xl font-semibold text-foreground">Analyzing your resume</h2>
      <p className="text-sm text-muted-foreground">This can take up to a minute.</p>
    </section>
  );
}

export function NewAnalysisView() {
  const router = useRouter();
  const [values, setValues] = useState<NewAnalysisValues>(EMPTY_VALUES);
  const [resume, setResume] = useState<File | null>(null);
  const [fieldErrors, setFieldErrors] = useState<NewAnalysisFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [phase, setPhase] = useState<SubmitPhase>('idle');

  function updateField(field: NewAnalysisField, value: string) {
    if (field === 'resume') {
      return;
    }
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => {
      if (!current[field]) {
        return current;
      }
      return { ...current, [field]: undefined };
    });
  }

  function handleFileChange(file: File | null) {
    setResume(file);
    setFieldErrors((current) => ({ ...current, resume: undefined }));
  }

  function handleFileReject(message: string) {
    setFieldErrors((current) => ({ ...current, resume: message }));
  }

  function resetForm() {
    setValues(EMPTY_VALUES);
    setResume(null);
    setFieldErrors({});
    setFormError(null);
    setPhase('idle');
  }

  async function startAnalysis(submissionId: string, token: string) {
    try {
      await analyzeSubmission(submissionId, token);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        redirectToLogin();
        return;
      }
    }
    // Next.js keeps page state mounted when navigating away, so reset here
    // instead of leaving the analyzing panel behind as stale state.
    resetForm();
    router.push(`/submissions/${submissionId}`);
    router.refresh();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase !== 'idle') {
      return;
    }

    const validation = validateNewAnalysis(values, resume);
    if (!validation.success) {
      setFieldErrors(validation.fieldErrors);
      return;
    }

    setFieldErrors({});
    setFormError(null);
    const token = await getAccessToken();
    if (!token) {
      redirectToLogin();
      return;
    }

    setPhase('creating');
    try {
      const created = await createSubmission({ token, ...validation.data });
      setPhase('analyzing');
      await startAnalysis(created.data.id, token);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        redirectToLogin();
        return;
      }
      setFormError(error instanceof ApiError ? error.message : FALLBACK_ERROR_MESSAGE);
      setPhase('idle');
    }
  }

  return (
    <div className="flex w-full flex-col gap-6 pb-6">
      <PageIntro />
      {phase === 'analyzing' ? (
        <AnalyzingPanel />
      ) : (
        <AnalysisForm
          values={values}
          resume={resume}
          fieldErrors={fieldErrors}
          formError={formError}
          phase={phase}
          onFieldChange={updateField}
          onFileChange={handleFileChange}
          onFileReject={handleFileReject}
          onSubmit={handleSubmit}
        />
      )}
    </div>
  );
}

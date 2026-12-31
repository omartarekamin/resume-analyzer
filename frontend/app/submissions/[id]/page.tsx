import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeftIcon, CircleAlertIcon } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AppHeader } from '@/components/app-header';
import { ResultsLoading } from './components/results-loading';
import { ResultsView } from './components/results-view';
import { SubmissionStateView } from './components/submission-state-view';
import { toCompleteSubmission, type ResultsViewKind } from './components/types';
import { loadSubmissionData } from './data';

export const metadata: Metadata = {
  title: 'Resume review | Resume Analyzer',
};

interface SubmissionPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function readParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
}

function parseView(value: string | string[] | undefined): ResultsViewKind {
  return readParam(value) === 'feedback' ? 'feedback' : 'overview';
}

function BackToDashboardLink() {
  return (
    <Link
      href="/dashboard"
      className="inline-flex items-center gap-1.5 text-sm font-semibold text-midnight underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <ArrowLeftIcon className="size-4" aria-hidden="true" />
      Back to dashboard
    </Link>
  );
}

function NotFoundState() {
  return (
    <div className="flex flex-col items-start gap-4 rounded-3xl bg-card p-6 shadow-lg shadow-midnight/5 sm:p-8">
      <h1 className="font-heading text-2xl font-bold text-foreground">Submission not found</h1>
      <p className="text-sm text-muted-foreground">
        This review does not exist or is not available for your account.
      </p>
      <BackToDashboardLink />
    </div>
  );
}

function LoadErrorState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-3xl bg-card p-6 shadow-lg shadow-midnight/5 sm:p-8">
      <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
        <CircleAlertIcon aria-hidden="true" />
        <AlertDescription>{message}</AlertDescription>
      </Alert>
      <BackToDashboardLink />
    </div>
  );
}

async function SubmissionContent({ params, searchParams }: SubmissionPageProps) {
  const [{ id }, resolvedSearchParams] = await Promise.all([params, searchParams]);
  const initialView = parseView(resolvedSearchParams.view);
  const { displayName, submission, error, notFound } = await loadSubmissionData(id);

  let body;
  if (notFound) {
    body = <NotFoundState />;
  } else if (error) {
    body = <LoadErrorState message={error} />;
  } else if (!submission) {
    body = <LoadErrorState message="Could not load this review. Try again." />;
  } else {
    const complete = toCompleteSubmission(submission);
    body = complete ? (
      <ResultsView submission={complete} initialView={initialView} />
    ) : (
      <SubmissionStateView submission={submission} />
    );
  }

  return (
    <>
      <AppHeader userName={displayName} active="dashboard" />
      {body}
    </>
  );
}

export default function SubmissionPage({ params, searchParams }: SubmissionPageProps) {
  return (
    <main className="aurora-page min-h-screen">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 pt-4 pb-12 sm:px-6">
        <Suspense fallback={<ResultsLoading />}>
          <SubmissionContent params={params} searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

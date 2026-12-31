import Link from 'next/link';
import {
  ActivityIcon,
  ArrowLeftIcon,
  CheckCircle2Icon,
  ClockIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from 'lucide-react';
import type { SubmissionDetail, SubmissionStatus } from '@/lib/schemas';
import { formatSubmissionDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { DeleteSubmissionDialog } from './delete-submission-dialog';

const STATUS_META: Record<
  SubmissionStatus,
  { label: string; title: string; description: string; icon: LucideIcon; tone: string }
> = {
  pending: {
    label: 'Pending',
    title: 'Ready to start',
    description: 'This submission is waiting for analysis.',
    icon: ClockIcon,
    tone: 'bg-cerulean/15 text-cerulean',
  },
  analyzing: {
    label: 'Analyzing',
    title: 'Analyzing your resume',
    description: 'Analysis is in progress. This can take up to a minute.',
    icon: ActivityIcon,
    tone: 'bg-marigold/25 text-midnight',
  },
  failed: {
    label: 'Failed',
    title: 'Analysis failed',
    description: 'Your file and job details are saved. Try the analysis again.',
    icon: TriangleAlertIcon,
    tone: 'bg-raspberry/15 text-destructive',
  },
  complete: {
    label: 'Complete',
    title: 'Review complete',
    description: 'The analysis result is ready.',
    icon: CheckCircle2Icon,
    tone: 'bg-sea-green/20 text-midnight',
  },
};

export function SubmissionStateView({ submission }: { submission: SubmissionDetail }) {
  const meta = STATUS_META[submission.status];
  const Icon = meta.icon;

  return (
    <div className="rounded-3xl bg-card p-5 shadow-lg shadow-midnight/5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-[0.2em] text-muted-foreground uppercase">
            Resume review
          </p>
          <h1 className="mt-1 font-heading text-3xl leading-tight font-extrabold tracking-tight text-foreground">
            {submission.companyName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {submission.jobTitle} ·{' '}
            <time dateTime={submission.createdAt}>
              {formatSubmissionDate(submission.createdAt)}
            </time>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold text-foreground">
            <Icon className="size-3.5" aria-hidden="true" />
            {meta.label}
          </span>
          {submission.status === 'failed' ? (
            <DeleteSubmissionDialog
              submissionId={submission.id}
              companyName={submission.companyName}
            />
          ) : null}
        </div>
      </div>

      <div className="mt-6 flex flex-col items-start gap-4 rounded-3xl bg-secondary/55 p-5 sm:flex-row sm:items-center sm:p-6">
        <span
          className={cn('flex size-12 shrink-0 items-center justify-center rounded-2xl', meta.tone)}
        >
          <Icon className="size-6" aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-heading text-xl font-bold text-foreground">{meta.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{meta.description}</p>
        </div>
      </div>

      <Link
        href="/dashboard"
        className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-midnight underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <ArrowLeftIcon className="size-4" aria-hidden="true" />
        Back to dashboard
      </Link>
    </div>
  );
}

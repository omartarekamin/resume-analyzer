import Link from 'next/link';
import {
  ActivityIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  ClockIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from 'lucide-react';
import type { SubmissionListItem, SubmissionStatus } from '@/lib/schemas';
import { formatFileSize, formatSubmissionDate, getInitials } from '@/lib/format';
import { cn } from '@/lib/utils';

const COMPANY_TONES = [
  'bg-sea-green/20 text-midnight',
  'bg-marigold/25 text-midnight',
  'bg-coral/20 text-midnight',
  'bg-cerulean/15 text-midnight',
] as const;

const PREVIEW_TONES = [
  'bg-sea-green/15',
  'bg-marigold/15',
  'bg-cerulean/10',
  'bg-coral/10',
] as const;

const STATUS_LABELS: Record<SubmissionStatus, string> = {
  complete: 'Complete',
  analyzing: 'Analyzing',
  failed: 'Failed',
  pending: 'Pending',
};

const STATUS_ICONS: Record<SubmissionStatus, LucideIcon> = {
  complete: CheckCircle2Icon,
  analyzing: ActivityIcon,
  failed: TriangleAlertIcon,
  pending: ClockIcon,
};

const STATUS_BADGE_TONES: Record<SubmissionStatus, string> = {
  complete: 'bg-sea-green/20 text-midnight',
  analyzing: 'bg-marigold/25 text-midnight',
  failed: 'bg-raspberry/15 text-destructive',
  pending: 'bg-cerulean/15 text-midnight',
};

const STATUS_CIRCLE_TONES: Record<SubmissionStatus, string> = {
  complete: 'bg-sea-green/20 text-midnight',
  analyzing: 'bg-marigold/25 text-midnight',
  failed: 'bg-raspberry/15 text-destructive',
  pending: 'bg-cerulean/15 text-cerulean',
};

const ACTION_LABELS: Record<SubmissionStatus, string> = {
  complete: 'Open review',
  analyzing: 'View progress',
  failed: 'Retry analysis',
  pending: 'Start analysis',
};

const STATE_PANELS: Record<
  Exclude<SubmissionStatus, 'complete'>,
  { title: string; description: string; icon: LucideIcon; panelTone: string; iconTone: string }
> = {
  pending: {
    title: 'Ready to start',
    description: 'Upload checked and saved. Start analysis when ready.',
    icon: ClockIcon,
    panelTone: 'bg-cerulean/10',
    iconTone: 'text-cerulean',
  },
  analyzing: {
    title: 'Analyzing your resume',
    description: 'The review is in progress. This can take up to a minute.',
    icon: ActivityIcon,
    panelTone: 'bg-marigold/15',
    iconTone: 'text-midnight',
  },
  failed: {
    title: 'Analysis failed',
    description: 'Your file and job details are saved. Retry when ready.',
    icon: TriangleAlertIcon,
    panelTone: 'bg-raspberry/10',
    iconTone: 'text-destructive',
  },
};

function pickTone(value: string, tones: readonly string[]): string {
  let sum = 0;
  for (const char of value) {
    sum += char.codePointAt(0) ?? 0;
  }
  return tones[sum % tones.length] ?? tones[0] ?? '';
}

function ScoreRing({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));

  return (
    <div
      className="relative flex size-16 shrink-0 flex-col items-center justify-center"
      role="img"
      aria-label={`Overall score: ${clamped} out of 100`}
    >
      <svg viewBox="0 0 36 36" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        <circle cx="18" cy="18" r="15.9155" fill="none" stroke="var(--muted)" strokeWidth="3" />
        <circle
          cx="18"
          cy="18"
          r="15.9155"
          fill="none"
          stroke="var(--primary)"
          strokeWidth="3"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${clamped} ${100 - clamped}`}
        />
      </svg>
      <span className="font-mono text-lg leading-none font-bold text-foreground" aria-hidden="true">
        {clamped}
      </span>
      <span
        className="font-mono text-[10px] leading-tight text-muted-foreground"
        aria-hidden="true"
      >
        /100
      </span>
    </div>
  );
}

function StatusBadge({ status }: { status: SubmissionStatus }) {
  const Icon = STATUS_ICONS[status];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold',
        STATUS_BADGE_TONES[status],
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  );
}

function ResumePreviewPanel({ fileName }: { fileName: string }) {
  return (
    <div
      className={cn(
        'relative flex h-32 items-center justify-center overflow-hidden rounded-2xl p-4',
        pickTone(fileName, PREVIEW_TONES),
      )}
      aria-hidden="true"
    >
      <div className="flex h-full w-3/5 flex-col gap-2 rounded-lg bg-card p-3 shadow-sm shadow-midnight/10">
        <div className="h-2 w-1/2 rounded-full bg-midnight" />
        <div className="h-1.5 w-2/3 rounded-full bg-midnight/20" />
        <div className="mt-1 grid flex-1 grid-cols-2 gap-2 overflow-hidden">
          <div className="flex flex-col gap-1.5">
            <div className="h-1.5 w-full rounded-full bg-midnight/15" />
            <div className="h-1.5 w-5/6 rounded-full bg-midnight/15" />
            <div className="h-1.5 w-full rounded-full bg-midnight/15" />
            <div className="h-1.5 w-2/3 rounded-full bg-midnight/15" />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="h-1.5 w-3/4 rounded-full bg-midnight/15" />
            <div className="h-1.5 w-full rounded-full bg-midnight/15" />
            <div className="h-1.5 w-5/6 rounded-full bg-midnight/15" />
            <div className="h-1.5 w-1/2 rounded-full bg-midnight/15" />
          </div>
        </div>
      </div>
    </div>
  );
}

function StatePanel({ status }: { status: Exclude<SubmissionStatus, 'complete'> }) {
  const panel = STATE_PANELS[status];
  const Icon = panel.icon;

  return (
    <div className={cn('flex h-32 items-center gap-3 rounded-2xl p-4', panel.panelTone)}>
      <span
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-xl bg-card shadow-sm shadow-midnight/5',
          panel.iconTone,
        )}
      >
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="font-heading text-sm font-semibold text-foreground">{panel.title}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{panel.description}</p>
      </div>
    </div>
  );
}

export function SubmissionCard({ submission }: { submission: SubmissionListItem }) {
  const isComplete = submission.status === 'complete';
  const score = submission.overallScore;
  const StatusIcon = STATUS_ICONS[submission.status];
  const showScoreRing = isComplete && score !== null;

  return (
    <Link
      href={`/submissions/${submission.id}`}
      className="group flex h-full flex-col gap-4 rounded-3xl bg-card p-5 text-card-foreground shadow-lg shadow-midnight/5 transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cn(
              'flex size-10 shrink-0 items-center justify-center rounded-xl text-xs font-semibold',
              pickTone(submission.companyName, COMPANY_TONES),
            )}
            aria-hidden="true"
          >
            {getInitials(submission.companyName)}
          </span>
          <div className="min-w-0">
            <h2 className="truncate font-heading text-base font-semibold text-foreground">
              {submission.companyName}
            </h2>
            <p className="truncate text-sm text-muted-foreground">{submission.jobTitle}</p>
          </div>
        </div>
        {showScoreRing ? (
          <ScoreRing score={score} />
        ) : (
          <span
            className={cn(
              'flex size-11 shrink-0 items-center justify-center rounded-full',
              STATUS_CIRCLE_TONES[submission.status],
            )}
            aria-hidden="true"
          >
            <StatusIcon className="size-5" />
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <StatusBadge status={submission.status} />
        <span aria-hidden="true">·</span>
        <time dateTime={submission.createdAt}>{formatSubmissionDate(submission.createdAt)}</time>
        <span aria-hidden="true">·</span>
        <span className="font-mono">{formatFileSize(submission.fileSize)}</span>
      </div>

      {submission.status === 'complete' ? (
        <ResumePreviewPanel fileName={submission.fileName} />
      ) : (
        <StatePanel status={submission.status} />
      )}

      <div className="mt-auto flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1 text-sm font-semibold text-midnight group-hover:text-cerulean">
          {ACTION_LABELS[submission.status]}
          <ArrowRightIcon className="size-4" aria-hidden="true" />
        </span>
        <span className="truncate font-mono text-xs text-muted-foreground">
          {submission.fileName}
        </span>
      </div>
    </Link>
  );
}

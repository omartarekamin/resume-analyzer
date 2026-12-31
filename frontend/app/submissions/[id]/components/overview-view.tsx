import { ArrowRightIcon, CheckCircle2Icon, ShieldCheckIcon } from 'lucide-react';
import { ResumePreviewPanel } from './resume-preview-panel';
import { DeleteSubmissionDialog } from './delete-submission-dialog';
import { SCORE_GROUP_META, getScoreMessage, getTipSummary } from './score-groups';
import { KeywordChip, ScoreBar, ScoreDot, ScoreRing, TipBadge } from './score-visuals';
import { RESULTS_DISCLAIMER, type CompleteSubmission, type ResultsViewKind } from './types';
import { formatSubmissionDate } from '@/lib/format';

function OverviewHeader({ submission }: { submission: CompleteSubmission }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold tracking-[0.2em] text-muted-foreground uppercase">
          Resume review
        </p>
        <h1 className="mt-1 font-heading text-3xl leading-tight font-extrabold tracking-tight text-foreground sm:text-4xl">
          {submission.companyName}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {submission.jobTitle} ·{' '}
          <time dateTime={submission.createdAt}>{formatSubmissionDate(submission.createdAt)}</time>
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sea-green/20 px-3 py-1.5 text-xs font-semibold text-midnight">
          <CheckCircle2Icon className="size-3.5" aria-hidden="true" />
          Complete
        </span>
        <DeleteSubmissionDialog submissionId={submission.id} companyName={submission.companyName} />
      </div>
    </div>
  );
}

function ScoreSummary({ submission }: { submission: CompleteSubmission }) {
  const { feedback } = submission;

  return (
    <div className="flex flex-col items-start gap-4 rounded-3xl bg-secondary/55 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6">
      <ScoreRing score={feedback.overallScore} />
      <div className="flex min-w-0 flex-col gap-2">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">
            Overall score
          </p>
          <h2 className="font-heading text-2xl leading-tight font-bold text-foreground">
            Your resume score
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {getScoreMessage(feedback.overallScore)}
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <span className="rounded-full bg-card px-3 py-1 text-xs font-medium text-foreground shadow-sm shadow-midnight/5">
            ATS readiness <span className="font-mono font-semibold">{feedback.ATS.score}</span>
          </span>
          <span className="rounded-full bg-card px-3 py-1 text-xs font-medium text-foreground shadow-sm shadow-midnight/5">
            5 score groups
          </span>
          <span className="rounded-full bg-card px-3 py-1 text-xs font-medium text-foreground shadow-sm shadow-midnight/5">
            {getTipSummary(feedback)}
          </span>
        </div>
      </div>
    </div>
  );
}

function ScoreRows({ submission }: { submission: CompleteSubmission }) {
  return (
    <ul className="flex list-none flex-col gap-2 p-0">
      {SCORE_GROUP_META.map((group) => {
        const { score } = submission.feedback[group.key];
        return (
          <li
            key={group.key}
            className="flex items-center gap-3 rounded-2xl bg-secondary/45 px-4 py-3"
          >
            <ScoreDot className={group.dotClass} />
            <span className="w-28 shrink-0 text-sm font-medium text-foreground">{group.label}</span>
            <ScoreBar score={score} barClass={group.barClass} />
            <span className="shrink-0 text-right font-mono text-xs font-semibold text-foreground">
              {score}
              <span className="font-normal text-muted-foreground">/100</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function AtsReadinessPanel({
  submission,
  feedbackHref,
  onShowFeedback,
}: {
  submission: CompleteSubmission;
  feedbackHref: string;
  onShowFeedback: () => void;
}) {
  const { ATS } = submission.feedback;
  const { missing } = submission.keywords;

  return (
    <section
      aria-labelledby="overview-ats-heading"
      className="flex flex-col gap-4 rounded-3xl bg-marigold/20 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-midnight text-sea-green">
            <ShieldCheckIcon className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="overview-ats-heading"
              className="font-heading text-lg font-bold text-foreground"
            >
              ATS readiness
            </h2>
            <p className="text-xs text-muted-foreground">
              How well your resume passes screening checks
            </p>
          </div>
        </div>
        <p className="font-mono text-2xl leading-none font-bold text-foreground">
          {ATS.score}
          <span className="text-sm font-normal text-muted-foreground">/100</span>
        </p>
      </div>

      <ul className="flex list-none flex-col gap-3 p-0">
        {ATS.tips.map((tip, index) => (
          <li key={`${tip.type}-${index}`} className="flex items-start gap-3">
            <TipBadge type={tip.type} />
            <p className="min-w-0 text-sm leading-relaxed text-foreground">{tip.tip}</p>
          </li>
        ))}
      </ul>

      {missing.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Missing keywords:</span>
          {missing.map((keyword) => (
            <KeywordChip key={keyword} tone="missing">
              {keyword}
            </KeywordChip>
          ))}
          <span>Add them only where you have real experience.</span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-xs text-muted-foreground">
          Next: review the other four score groups, keywords and example rewrites.
        </p>
        <a
          href={feedbackHref}
          onClick={(event) => {
            event.preventDefault();
            onShowFeedback();
          }}
          className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-sm font-semibold text-midnight underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          All feedback
          <ArrowRightIcon className="size-4" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}

export function OverviewView({
  submission,
  getViewHref,
  onSelectView,
}: {
  submission: CompleteSubmission;
  getViewHref: (view: ResultsViewKind) => string;
  onSelectView: (view: ResultsViewKind) => void;
}) {
  const feedbackHref = getViewHref('feedback');

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.86fr)_minmax(0,1.14fr)] lg:items-start">
      <ResumePreviewPanel submission={submission} />

      <div className="flex min-w-0 flex-col gap-4">
        <article className="flex flex-col gap-5 rounded-3xl bg-card p-5 shadow-lg shadow-midnight/5 sm:p-7">
          <OverviewHeader submission={submission} />
          <ScoreSummary submission={submission} />
          <ScoreRows submission={submission} />
          <AtsReadinessPanel
            submission={submission}
            feedbackHref={feedbackHref}
            onShowFeedback={() => onSelectView('feedback')}
          />
        </article>
        <p className="px-2 text-[11px] leading-relaxed text-muted-foreground">
          {RESULTS_DISCLAIMER}
        </p>
      </div>
    </div>
  );
}

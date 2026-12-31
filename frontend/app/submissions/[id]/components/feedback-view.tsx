import { ChevronLeftIcon } from 'lucide-react';
import { OTHER_SCORE_GROUPS, SCORE_GROUP_META, type ScoreGroupMeta } from './score-groups';
import { KeywordChip, ScoreDot, ScoreRing, TipBadge } from './score-visuals';
import { RESULTS_DISCLAIMER, type CompleteSubmission, type ResultsViewKind } from './types';
import { formatSubmissionDate } from '@/lib/format';
import type { ScoreGroup, Tip } from '@/lib/schemas';

function TipList({ tips, stacked = false }: { tips: Tip[]; stacked?: boolean }) {
  if (stacked) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {tips.map((tip, index) => (
          <div key={`${tip.type}-${index}`} className="flex flex-col items-start gap-1.5">
            <TipBadge type={tip.type} />
            <p className="text-sm leading-relaxed text-foreground">{tip.tip}</p>
          </div>
        ))}
      </div>
    );
  }

  return (
    <ul className="flex list-none flex-col gap-3 p-0">
      {tips.map((tip, index) => (
        <li key={`${tip.type}-${index}`} className="flex items-start gap-2.5">
          <TipBadge type={tip.type} />
          <p className="min-w-0 text-sm leading-relaxed text-foreground">{tip.tip}</p>
        </li>
      ))}
    </ul>
  );
}

function Sidebar({ submission }: { submission: CompleteSubmission }) {
  const { feedback, keywords } = submission;

  return (
    <aside className="flex flex-col gap-4 rounded-3xl bg-card p-5 shadow-lg shadow-midnight/5 lg:sticky lg:top-4">
      <p className="text-[11px] font-semibold tracking-[0.2em] text-muted-foreground uppercase">
        Feedback details
      </p>

      <div className="flex flex-col gap-3 rounded-2xl bg-midnight p-4 text-sea-mist">
        <div className="flex items-center gap-3">
          <ScoreRing score={feedback.overallScore} size="sm" tone="dark" />
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-[0.18em] text-sea-mist/70 uppercase">
              Overall score
            </p>
            <h2 className="truncate font-heading text-base font-bold text-white">
              {submission.companyName}
            </h2>
          </div>
        </div>
        <div className="text-xs leading-relaxed text-sea-mist/85">
          <p className="truncate">{submission.jobTitle}</p>
          <p>
            <time dateTime={submission.createdAt}>
              {formatSubmissionDate(submission.createdAt)}
            </time>{' '}
            · Complete
          </p>
        </div>
      </div>

      <nav aria-label="Score sections">
        <ul className="flex list-none flex-col gap-2 p-0">
          {SCORE_GROUP_META.map((group) => (
            <li key={group.key}>
              <a
                href={`#${group.id}`}
                className="flex items-center justify-between gap-2 rounded-xl bg-secondary/55 px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
              >
                <span className="flex items-center gap-2">
                  <ScoreDot className={group.dotClass} />
                  {group.label}
                </span>
                <span className="font-mono text-xs font-semibold">{feedback[group.key].score}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="flex flex-col gap-4 rounded-2xl bg-secondary/55 p-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-foreground">Matched keywords</h3>
            <span className="font-mono text-xs text-muted-foreground">
              {keywords.matched.length}
            </span>
          </div>
          {keywords.matched.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {keywords.matched.map((keyword) => (
                <KeywordChip key={keyword}>{keyword}</KeywordChip>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">No matched keywords.</p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-foreground">Missing keywords</h3>
            <span className="font-mono text-xs text-muted-foreground">
              {keywords.missing.length}
            </span>
          </div>
          {keywords.missing.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {keywords.missing.map((keyword) => (
                <KeywordChip key={keyword} tone="missing">
                  {keyword}
                </KeywordChip>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">No missing keywords.</p>
          )}
        </div>
      </div>

      <p className="mt-auto text-[11px] leading-relaxed text-muted-foreground">
        {RESULTS_DISCLAIMER}
      </p>
    </aside>
  );
}

function AtsSection({ ATS }: { ATS: ScoreGroup }) {
  return (
    <section
      id="ats-readiness"
      aria-labelledby="feedback-ats-heading"
      className="scroll-mt-4 rounded-3xl bg-marigold/20 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <div className="flex items-center gap-2">
            <ScoreDot className="bg-sea-green" />
            <h2
              id="feedback-ats-heading"
              className="font-heading text-lg font-bold text-foreground"
            >
              ATS readiness
            </h2>
          </div>
          <p className="text-xs text-muted-foreground">
            How well your resume passes screening checks
          </p>
        </div>
        <p className="font-mono text-2xl leading-none font-bold text-foreground">
          {ATS.score}
          <span className="text-sm font-normal text-muted-foreground">/100</span>
        </p>
      </div>
      <div className="mt-4">
        <TipList tips={ATS.tips} stacked />
      </div>
    </section>
  );
}

function ScoreGroupCard({
  group,
  scoreGroup,
  matchedKeywords,
}: {
  group: ScoreGroupMeta;
  scoreGroup: ScoreGroup;
  matchedKeywords?: string[];
}) {
  return (
    <section
      id={group.id}
      aria-labelledby={`${group.id}-heading`}
      className="flex scroll-mt-4 flex-col gap-4 rounded-3xl bg-card p-5 shadow-lg shadow-midnight/5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ScoreDot className={group.dotClass} />
          <h2 id={`${group.id}-heading`} className="font-heading text-lg font-bold text-foreground">
            {group.label}
          </h2>
        </div>
        <p className="font-mono text-sm font-semibold text-foreground">
          {scoreGroup.score}
          <span className="font-normal text-muted-foreground">/100</span>
        </p>
      </div>
      <TipList tips={scoreGroup.tips} />
      {matchedKeywords && matchedKeywords.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {matchedKeywords.map((keyword) => (
            <KeywordChip key={keyword}>{keyword}</KeywordChip>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function ExampleRewrites({ submission }: { submission: CompleteSubmission }) {
  const { exampleRewrites } = submission;
  const heading = exampleRewrites.length === 1 ? 'Example rewrite' : 'Example rewrites';

  return (
    <section
      aria-labelledby="example-rewrites-heading"
      className="flex flex-col gap-4 rounded-3xl bg-midnight p-5 text-sea-mist shadow-lg shadow-midnight/10 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="example-rewrites-heading" className="font-heading text-lg font-bold text-white">
          {heading}
        </h2>
        <p className="text-xs text-sea-mist/75">Placeholders only · no invented facts</p>
      </div>

      {exampleRewrites.length === 0 ? (
        <p className="text-sm text-sea-mist/80">No example rewrites for this analysis.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {exampleRewrites.map((rewrite, index) => (
            <div
              key={`${rewrite.original}-${index}`}
              className="flex flex-col gap-3 rounded-2xl bg-sea-mist/5 p-4"
            >
              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl bg-sea-mist/10 p-3">
                  <p className="text-[10px] font-semibold tracking-[0.18em] text-sea-mist/65 uppercase">
                    Original
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-sea-mist/90">
                    {rewrite.original}
                  </p>
                </div>
                <div className="rounded-xl bg-sea-mist/10 p-3">
                  <p className="text-[10px] font-semibold tracking-[0.18em] text-sea-mist/65 uppercase">
                    Improved
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-white">{rewrite.improved}</p>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-sea-mist/80">{rewrite.note}</p>
            </div>
          ))}
          <p className="text-xs leading-relaxed text-sea-mist/75">
            Use a real result from your experience. Replace each placeholder with a fact you can
            support in an interview.
          </p>
        </div>
      )}
    </section>
  );
}

export function FeedbackView({
  submission,
  getViewHref,
  onSelectView,
}: {
  submission: CompleteSubmission;
  getViewHref: (view: ResultsViewKind) => string;
  onSelectView: (view: ResultsViewKind) => void;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start xl:grid-cols-[20rem_minmax(0,1fr)]">
      <Sidebar submission={submission} />

      <div className="flex min-w-0 flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.2em] text-muted-foreground uppercase">
              Resume review
            </p>
            <h1 className="mt-1 font-heading text-3xl leading-tight font-extrabold tracking-tight text-foreground sm:text-4xl">
              What works{' '}
              <span className="bg-gradient-to-r from-midnight to-cerulean bg-clip-text text-transparent">
                and what to improve
              </span>
            </h1>
          </div>
          <a
            href={getViewHref('overview')}
            onClick={(event) => {
              event.preventDefault();
              onSelectView('overview');
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-card px-4 text-sm font-semibold text-foreground shadow-sm shadow-midnight/5 transition-colors hover:bg-card/80 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <ChevronLeftIcon className="size-4" aria-hidden="true" />
            Back to overview
          </a>
        </div>

        <AtsSection ATS={submission.feedback.ATS} />

        <div className="grid gap-5 sm:grid-cols-2">
          {OTHER_SCORE_GROUPS.map((group) => (
            <ScoreGroupCard
              key={group.key}
              group={group}
              scoreGroup={submission.feedback[group.key]}
              matchedKeywords={group.key === 'skills' ? submission.keywords.matched : undefined}
            />
          ))}
        </div>

        <ExampleRewrites submission={submission} />

        <p className="px-2 text-[11px] leading-relaxed text-muted-foreground">
          {RESULTS_DISCLAIMER}
        </p>
      </div>
    </div>
  );
}

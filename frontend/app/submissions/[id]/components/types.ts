import type { ExampleRewrite, Feedback, Keywords, SubmissionDetail } from '@/lib/schemas';

export const RESULTS_DISCLAIMER =
  "Scores are guidance only. This does not reproduce any employer's ATS and does not guarantee interviews.";

export type ResultsViewKind = 'overview' | 'feedback';

export interface CompleteSubmission extends SubmissionDetail {
  status: 'complete';
  feedback: Feedback;
  keywords: Keywords;
  exampleRewrites: ExampleRewrite[];
}

export function toCompleteSubmission(submission: SubmissionDetail): CompleteSubmission | null {
  if (
    submission.status !== 'complete' ||
    !submission.feedback ||
    !submission.keywords ||
    submission.exampleRewrites === null
  ) {
    return null;
  }

  return {
    ...submission,
    status: 'complete',
    feedback: submission.feedback,
    keywords: submission.keywords,
    exampleRewrites: submission.exampleRewrites,
  };
}

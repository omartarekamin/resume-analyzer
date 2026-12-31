'use client';

import { useState } from 'react';
import { FeedbackView } from './feedback-view';
import { OverviewView } from './overview-view';
import type { CompleteSubmission, ResultsViewKind } from './types';

export function ResultsView({
  submission,
  initialView,
}: {
  submission: CompleteSubmission;
  initialView: ResultsViewKind;
}) {
  const [view, setView] = useState<ResultsViewKind>(initialView);

  function getViewHref(nextView: ResultsViewKind): string {
    return `/submissions/${encodeURIComponent(submission.id)}?view=${nextView}`;
  }

  function selectView(nextView: ResultsViewKind) {
    setView(nextView);
    window.history.replaceState(window.history.state, '', getViewHref(nextView));
  }

  if (view === 'feedback') {
    return (
      <FeedbackView submission={submission} getViewHref={getViewHref} onSelectView={selectView} />
    );
  }

  return (
    <OverviewView submission={submission} getViewHref={getViewHref} onSelectView={selectView} />
  );
}

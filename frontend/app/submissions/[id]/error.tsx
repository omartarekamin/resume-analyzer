'use client';

import { RouteError } from '@/components/route-error';

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteError
      title="Could not load this review"
      description="Try loading the submission again."
      onReset={reset}
    />
  );
}

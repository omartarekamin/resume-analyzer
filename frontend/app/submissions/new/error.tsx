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
      title="Could not load the new analysis page"
      description="Try loading the form again."
      onReset={reset}
    />
  );
}

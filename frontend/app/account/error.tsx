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
      title="Could not load your account"
      description="Try loading your account details again."
      onReset={reset}
    />
  );
}

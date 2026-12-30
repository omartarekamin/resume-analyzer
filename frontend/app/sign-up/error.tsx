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
      title="Something went wrong"
      description="Try loading the sign-up page again."
      onReset={reset}
    />
  );
}

import { Spinner } from '@/components/ui/spinner';

function Shimmer({ className }: { className: string }) {
  return <div aria-hidden="true" className={`skeleton-shimmer ${className}`} />;
}

export function ResultsLoading() {
  return (
    <div role="status" aria-live="polite" className="flex w-full flex-col gap-6">
      <div
        aria-hidden="true"
        className="flex items-center justify-between gap-3 rounded-3xl bg-card/95 px-4 py-3 shadow-lg shadow-midnight/5 sm:rounded-full"
      >
        <Shimmer className="h-8 w-40 rounded-full" />
        <Shimmer className="h-9 w-32 rounded-full" />
      </div>

      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner className="size-4" aria-hidden="true" />
        Loading review
      </div>

      <div
        aria-hidden="true"
        className="grid gap-6 lg:grid-cols-[minmax(0,0.86fr)_minmax(0,1.14fr)]"
      >
        <div className="h-[34rem] animate-pulse rounded-3xl bg-card/70" />
        <div className="flex flex-col gap-4">
          <div className="h-[34rem] animate-pulse rounded-3xl bg-card/70" />
          <div className="h-16 animate-pulse rounded-3xl bg-card/50" />
        </div>
      </div>
    </div>
  );
}

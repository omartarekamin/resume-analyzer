import { Spinner } from '@/components/ui/spinner';

function Shimmer({ className }: { className: string }) {
  return <div aria-hidden="true" className={`skeleton-shimmer ${className}`} />;
}

export function NewAnalysisLoading() {
  return (
    <div role="status" aria-live="polite" className="flex w-full flex-col gap-6 pb-6">
      <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Spinner className="size-4" aria-hidden="true" />
        Loading new analysis
      </div>

      <div aria-hidden="true" className="flex flex-col items-center gap-3">
        <Shimmer className="h-3 w-24 rounded-full" />
        <Shimmer className="h-11 w-[min(80vw,34rem)] rounded-2xl" />
        <Shimmer className="h-4 w-64 max-w-full rounded-full" />
      </div>

      <div aria-hidden="true" className="mx-auto flex w-full max-w-[52.5rem] flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Shimmer className="h-3 w-24 rounded-full" />
          <div className="h-12 rounded-xl bg-card/80" />
        </div>
        <div className="flex flex-col gap-2">
          <Shimmer className="h-3 w-20 rounded-full" />
          <div className="h-12 rounded-xl bg-card/80" />
        </div>
        <div className="flex flex-col gap-2">
          <Shimmer className="h-3 w-28 rounded-full" />
          <div className="h-[6.5rem] rounded-xl bg-card/80" />
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <Shimmer className="h-3 w-24 rounded-full" />
            <Shimmer className="h-3 w-36 rounded-full" />
          </div>
          <div className="h-[8.625rem] rounded-3xl bg-card/80" />
        </div>
        <div className="h-14 rounded-full bg-primary/40" />
      </div>
    </div>
  );
}

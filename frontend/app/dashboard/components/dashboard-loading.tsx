import { Spinner } from '@/components/ui/spinner';

export function DashboardLoading() {
  return (
    <div role="status" className="flex flex-col gap-4 pt-10">
      <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Spinner className="size-4" />
        Loading submissions
      </div>
      <div className="grid gap-5 lg:grid-cols-3" aria-hidden="true">
        {[0, 1, 2].map((item) => (
          <div key={item} className="h-64 animate-pulse rounded-3xl bg-card/80" />
        ))}
      </div>
    </div>
  );
}

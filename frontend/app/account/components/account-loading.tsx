import { Spinner } from '@/components/ui/spinner';

export function AccountLoading() {
  return (
    <div role="status" className="flex flex-col gap-4 pt-10">
      <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Spinner className="size-4" />
        Loading account
      </div>
      <div className="flex flex-col gap-5" aria-hidden="true">
        <div className="h-40 animate-pulse rounded-3xl bg-card/80" />
        <div className="h-40 animate-pulse rounded-3xl bg-card/80" />
      </div>
    </div>
  );
}

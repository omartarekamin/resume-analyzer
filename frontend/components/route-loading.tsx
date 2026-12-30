import { Spinner } from '@/components/ui/spinner';

export function RouteLoading({ label = 'Loading' }: { label?: string }) {
  return (
    <main className="aurora-page flex min-h-screen items-center justify-center px-4">
      <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner className="size-5" />
        {label}
      </div>
    </main>
  );
}

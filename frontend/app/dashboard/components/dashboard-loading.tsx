import { SearchIcon } from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';

const CARD_PREVIEW_TONES = ['bg-sea-green/10', 'bg-marigold/10', 'bg-coral/10'] as const;

function Shimmer({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('skeleton-shimmer rounded-full', className)} />;
}

function HeaderSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex w-full flex-wrap items-center justify-between gap-2 rounded-3xl bg-card/95 px-3 py-2.5 shadow-lg shadow-midnight/5 backdrop-blur sm:rounded-full sm:px-4"
    >
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <div className="flex items-center gap-2 px-1.5 py-1">
          <span className="flex size-8 items-center justify-center rounded-xl bg-sea-green/20">
            <Shimmer className="size-4 rounded-md" />
          </span>
          <Shimmer className="h-4 w-28" />
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <Shimmer className="h-8 w-28" />
          <Shimmer className="h-8 w-28" />
          <Shimmer className="h-8 w-20" />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Shimmer className="h-9 w-32" />
        <Shimmer className="size-9" />
      </div>
    </div>
  );
}

function HeroSkeleton() {
  return (
    <section
      aria-hidden="true"
      className="flex flex-col items-center gap-3 px-2 pt-4 text-center sm:pt-8"
    >
      <div className="flex flex-col items-center gap-2.5">
        <Shimmer className="h-10 w-[min(86vw,28rem)] rounded-2xl sm:h-12 lg:h-14" />
        <Shimmer className="h-10 w-[min(66vw,21rem)] rounded-2xl sm:h-12 lg:h-14" />
      </div>
      <Shimmer className="mt-1 h-4 w-64 max-w-full" />
    </section>
  );
}

function SearchSkeleton() {
  return (
    <section
      aria-hidden="true"
      className="mx-auto flex w-full max-w-2xl flex-col items-center gap-2"
    >
      <Shimmer className="h-3 w-44" />
      <div className="flex h-12 w-full items-center gap-2 rounded-full bg-card px-4 shadow-lg shadow-midnight/5">
        <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <Shimmer className="h-3.5 w-52 max-w-[60%]" />
        <Shimmer className="ml-auto h-6 w-20" />
      </div>
    </section>
  );
}

function CardPreviewSkeleton({ index }: { index: number }) {
  const tone = CARD_PREVIEW_TONES[index % CARD_PREVIEW_TONES.length] ?? CARD_PREVIEW_TONES[0];

  return (
    <div className={cn('flex h-32 items-center justify-center rounded-2xl p-4', tone)}>
      <div className="flex h-full w-3/5 flex-col gap-2 rounded-lg bg-card p-3 shadow-sm shadow-midnight/10">
        <Shimmer className="h-2 w-1/2" />
        <Shimmer className="h-1.5 w-2/3" />
        <div className="mt-1 grid flex-1 grid-cols-2 gap-2 overflow-hidden">
          <div className="flex flex-col gap-1.5">
            <Shimmer className="h-1.5 w-full" />
            <Shimmer className="h-1.5 w-5/6" />
            <Shimmer className="h-1.5 w-full" />
            <Shimmer className="h-1.5 w-2/3" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Shimmer className="h-1.5 w-3/4" />
            <Shimmer className="h-1.5 w-full" />
            <Shimmer className="h-1.5 w-5/6" />
            <Shimmer className="h-1.5 w-1/2" />
          </div>
        </div>
      </div>
    </div>
  );
}

function CardSkeleton({ index }: { index: number }) {
  return (
    <div
      aria-hidden="true"
      className="flex h-full flex-col gap-4 rounded-3xl bg-card p-5 shadow-lg shadow-midnight/5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <Shimmer className="size-10 shrink-0 rounded-xl" />
          <div className="flex flex-col gap-2 pt-0.5">
            <Shimmer className="h-4 w-32 max-w-[32vw]" />
            <Shimmer className="h-3 w-24 max-w-[26vw]" />
          </div>
        </div>
        <div className="relative flex size-16 shrink-0 items-center justify-center">
          <div className="absolute inset-0 rounded-full border-4 border-muted" />
          <div className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-sea-green/70 [animation-duration:2.4s] motion-reduce:animate-none" />
          <Shimmer className="size-8" />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Shimmer className="h-6 w-24" />
        <Shimmer className="h-3 w-16" />
        <Shimmer className="h-3 w-12" />
      </div>

      <CardPreviewSkeleton index={index} />

      <div className="mt-auto flex items-center justify-between gap-3">
        <Shimmer className="h-4 w-24" />
        <Shimmer className="h-3 w-28 max-w-[42%]" />
      </div>
    </div>
  );
}

function PaginationSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col items-center justify-between gap-3 px-1 pt-1 sm:flex-row"
    >
      <Shimmer className="h-3 w-48" />
      <div className="flex items-center gap-2">
        <Shimmer className="size-8" />
        <Shimmer className="h-3 w-10" />
        <Shimmer className="size-8" />
      </div>
    </div>
  );
}

export function DashboardLoading() {
  return (
    <div role="status" aria-live="polite" className="flex w-full flex-col gap-8 pb-6">
      <HeaderSkeleton />
      <HeroSkeleton />
      <SearchSkeleton />

      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3 px-1">
          <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Spinner className="size-3.5 text-cerulean" aria-hidden="true" />
            Loading submissions
          </span>
          <span aria-hidden="true" className="skeleton-shimmer h-3 w-20 rounded-full" />
        </div>
        <div className="grid gap-5 lg:grid-cols-3" aria-hidden="true">
          {[0, 1, 2].map((index) => (
            <CardSkeleton key={index} index={index} />
          ))}
        </div>
        <PaginationSkeleton />
      </div>
    </div>
  );
}

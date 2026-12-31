import { CheckCircle2Icon, TriangleAlertIcon } from 'lucide-react';
import type { Tip } from '@/lib/schemas';
import { cn } from '@/lib/utils';

function clampScore(score: number): number {
  return Math.max(0, Math.min(100, score));
}

export function ScoreRing({
  score,
  size = 'lg',
  tone = 'light',
}: {
  score: number;
  size?: 'lg' | 'sm';
  tone?: 'light' | 'dark';
}) {
  const clamped = clampScore(score);
  const isLarge = size === 'lg';

  return (
    <div
      className={cn(
        'relative flex shrink-0 flex-col items-center justify-center',
        isLarge ? 'size-28' : 'size-16',
      )}
      role="img"
      aria-label={`Overall score: ${clamped} out of 100`}
    >
      <svg viewBox="0 0 36 36" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        <circle
          cx="18"
          cy="18"
          r="15.9155"
          fill="none"
          strokeWidth={isLarge ? 3.2 : 3}
          className={tone === 'dark' ? 'stroke-sea-mist/20' : 'stroke-secondary'}
        />
        <circle
          cx="18"
          cy="18"
          r="15.9155"
          fill="none"
          strokeWidth={isLarge ? 3.2 : 3}
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${clamped} ${100 - clamped}`}
          className="stroke-primary"
        />
      </svg>
      <span
        className={cn(
          'font-mono leading-none font-bold',
          isLarge ? 'text-2xl' : 'text-base',
          tone === 'dark' ? 'text-white' : 'text-foreground',
        )}
        aria-hidden="true"
      >
        {clamped}
      </span>
      <span
        className={cn(
          'font-mono leading-tight',
          isLarge ? 'text-xs' : 'text-[9px]',
          tone === 'dark' ? 'text-sea-mist/75' : 'text-muted-foreground',
        )}
        aria-hidden="true"
      >
        /100
      </span>
    </div>
  );
}

export function TipBadge({ type }: { type: Tip['type'] }) {
  const isGood = type === 'good';
  const Icon = isGood ? CheckCircle2Icon : TriangleAlertIcon;

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] leading-tight font-semibold text-midnight',
        isGood ? 'bg-sea-green/25' : 'bg-marigold/40',
      )}
    >
      <Icon className="size-3" aria-hidden="true" />
      {isGood ? 'Good' : 'Improve'}
    </span>
  );
}

export function KeywordChip({
  children,
  tone = 'matched',
}: {
  children: string;
  tone?: 'matched' | 'missing';
}) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center truncate rounded-full px-2.5 py-1 text-xs font-medium',
        tone === 'matched' ? 'bg-sea-green/15 text-midnight' : 'bg-raspberry/15 text-destructive',
      )}
    >
      {children}
    </span>
  );
}

export function ScoreBar({ score, barClass }: { score: number; barClass: string }) {
  const clamped = clampScore(score);

  return (
    <div
      className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-secondary"
      aria-hidden="true"
    >
      <div
        className={cn('h-full rounded-full transition-[width]', barClass)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function ScoreDot({ className }: { className: string }) {
  return <span className={cn('size-2 shrink-0 rounded-full', className)} aria-hidden="true" />;
}

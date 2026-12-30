'use client';

import Link from 'next/link';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  PlusIcon,
  SearchIcon,
  ShieldCheckIcon,
} from 'lucide-react';
import { SubmissionCard } from './submission-card';
import { useDashboardSearch } from '../hooks/use-dashboard-search';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import type { Pagination, SubmissionListItem, SubmissionsListResponse } from '@/lib/schemas';
import { cn } from '@/lib/utils';

function SearchSection({
  value,
  resultCount,
  isLoading,
  loadingLabel,
  onChange,
}: {
  value: string;
  resultCount: number | null;
  isLoading: boolean;
  loadingLabel: string;
  onChange: (value: string) => void;
}) {
  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-2">
      <label
        htmlFor="submission-search"
        className="text-center text-xs font-semibold text-foreground"
      >
        Search by company or job title
      </label>
      <div className="flex h-12 items-center gap-2 rounded-full bg-card px-4 shadow-lg shadow-midnight/5 focus-within:ring-3 focus-within:ring-ring/40">
        <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <Input
          id="submission-search"
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={'Try "Northwind" or "Engineer"'}
          autoComplete="off"
          className="h-10 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 md:text-sm"
        />
        {isLoading ? (
          <span
            role="status"
            aria-live="polite"
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground"
          >
            <Spinner aria-hidden="true" className="size-3.5 text-cerulean" />
            {loadingLabel}
          </span>
        ) : resultCount !== null ? (
          <span
            className="shrink-0 rounded-full bg-muted px-2.5 py-1 font-mono text-xs text-muted-foreground"
            aria-live="polite"
          >
            {resultCount} {resultCount === 1 ? 'result' : 'results'}
          </span>
        ) : null}
      </div>
    </section>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Alert
      variant="destructive"
      className="mx-auto max-w-2xl gap-3 rounded-2xl border-0 bg-card p-4 shadow-lg shadow-midnight/5"
    >
      <CircleAlertIcon aria-hidden="true" />
      <AlertDescription className="flex flex-col items-start gap-3 text-foreground">
        <span>{message}</span>
        <Button type="button" variant="outline" onClick={onRetry} className="rounded-full">
          Try again
        </Button>
      </AlertDescription>
    </Alert>
  );
}

function EmptyState() {
  return (
    <section className="flex flex-col items-center gap-3 text-center">
      <Link
        href="/submissions/new"
        className={cn(
          buttonVariants({ size: 'lg' }),
          'h-12 rounded-full bg-primary px-6 text-base font-semibold text-primary-foreground hover:bg-primary/90',
        )}
      >
        <PlusIcon className="size-4" aria-hidden="true" />
        New analysis
      </Link>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <ShieldCheckIcon className="size-3.5" aria-hidden="true" />
        PDF or .docx · up to 20 MB · about a minute
      </p>
    </section>
  );
}

function NoResultsState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <section className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-3xl bg-card px-6 py-10 text-center shadow-lg shadow-midnight/5">
      <SearchIcon className="size-6 text-muted-foreground" aria-hidden="true" />
      <h2 className="font-heading text-xl font-semibold text-foreground">{title}</h2>
      <p className="text-sm text-muted-foreground">{description}</p>
      <Button type="button" variant="outline" onClick={onAction} className="rounded-full">
        {actionLabel}
      </Button>
    </section>
  );
}

function SubmissionsPagination({
  page,
  pagination,
  isLoading,
  onPageChange,
}: {
  page: number;
  pagination: Pagination;
  isLoading: boolean;
  onPageChange: (page: number) => void;
}) {
  const from = (page - 1) * pagination.limit + 1;
  const to = Math.min(page * pagination.limit, pagination.total);
  const totalPages = Math.max(pagination.totalPages, 1);

  return (
    <div className="flex flex-col items-center justify-between gap-3 pt-1 text-xs text-muted-foreground sm:flex-row">
      <p>
        Showing{' '}
        <span className="font-mono text-foreground">
          {from}–{to}
        </span>{' '}
        of <span className="font-mono text-foreground">{pagination.total}</span> ·{' '}
        {pagination.limit} per page
      </p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Previous page"
          disabled={isLoading || page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded-full bg-card"
        >
          <ChevronLeftIcon aria-hidden="true" />
        </Button>
        <span className="font-mono text-xs text-foreground" aria-live="polite">
          {page} / {totalPages}
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Next page"
          disabled={isLoading || page >= pagination.totalPages}
          onClick={() => onPageChange(page + 1)}
          className="rounded-full bg-card"
        >
          <ChevronRightIcon aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

function SubmissionGrid({
  items,
  pagination,
  page,
  isLoading,
  onPageChange,
}: {
  items: SubmissionListItem[];
  pagination: Pagination;
  page: number;
  isLoading: boolean;
  onPageChange: (page: number) => void;
}) {
  return (
    <div
      aria-busy={isLoading}
      className={cn(
        'flex flex-col gap-8 transition-opacity',
        isLoading ? 'opacity-60' : 'opacity-100',
      )}
    >
      <div className="flex items-center justify-between gap-3 px-1 text-sm">
        <p className="font-semibold text-foreground">
          {pagination.total} {pagination.total === 1 ? 'submission' : 'submissions'}
        </p>
        <p className="text-xs text-muted-foreground">Newest first</p>
      </div>
      <ul className="dashboard-card-grid list-none p-0">
        {items.map((item) => (
          <li key={item.id} className="min-w-0">
            <SubmissionCard submission={item} />
          </li>
        ))}
      </ul>
      <SubmissionsPagination
        page={page}
        pagination={pagination}
        isLoading={isLoading}
        onPageChange={onPageChange}
      />
    </div>
  );
}

interface DashboardBodyProps {
  result: SubmissionsListResponse | null;
  error: string | null;
  isSearching: boolean;
  isLoading: boolean;
  page: number;
  onRetry: () => void;
  onClearSearch: () => void;
  onPageChange: (page: number) => void;
}

function DashboardBody({
  result,
  error,
  isSearching,
  isLoading,
  page,
  onRetry,
  onClearSearch,
  onPageChange,
}: DashboardBodyProps) {
  if (error) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }
  if (!result) {
    return null;
  }

  const { items, pagination } = result.data;

  if (pagination.total === 0 && isSearching) {
    return (
      <NoResultsState
        title="No submissions match your search."
        description="Try a different company or job title."
        actionLabel="Clear search"
        onAction={onClearSearch}
      />
    );
  }
  if (pagination.total === 0) {
    return <EmptyState />;
  }
  if (items.length === 0) {
    return (
      <NoResultsState
        title="No submissions on this page."
        description="Go back to the first page to see your submissions."
        actionLabel="Back to first page"
        onAction={() => onPageChange(1)}
      />
    );
  }
  return (
    <SubmissionGrid
      items={items}
      pagination={pagination}
      page={page}
      isLoading={isLoading}
      onPageChange={onPageChange}
    />
  );
}

export interface DashboardViewProps {
  result: SubmissionsListResponse | null;
  error: string | null;
  q: string;
  page: number;
}

export function DashboardView({ result, error, q, page }: DashboardViewProps) {
  const { searchText, setSearchText, clearSearch, changePage, refresh, isPending } =
    useDashboardSearch(q);
  const isSearching = q.length > 0;
  const isSearchInputPending = searchText.trim() !== q;
  const isLoading = isPending || isSearchInputPending;
  const loadingLabel = isSearchInputPending ? 'Searching submissions' : 'Loading submissions';
  const total = result?.data.pagination.total ?? null;
  const isPristineEmpty = !error && total === 0 && !isSearching;

  return (
    <div className="flex w-full flex-col gap-8 pb-6">
      <section className="flex flex-col items-center gap-3 px-2 pt-4 text-center sm:pt-8">
        <h1 className="font-heading text-4xl leading-[1.05] font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
          Track your resume reviews
          <span className="block bg-gradient-to-r from-midnight to-cerulean bg-clip-text text-transparent">
            &amp; ATS readiness.
          </span>
        </h1>
        <p className="max-w-md text-base text-muted-foreground sm:text-lg">
          {isPristineEmpty
            ? 'Upload your first resume and paste a job description to get specific feedback for the role.'
            : 'Review your submissions and check AI-powered feedback.'}
        </p>
      </section>

      {isPristineEmpty ? null : (
        <SearchSection
          value={searchText}
          resultCount={total}
          isLoading={isLoading}
          loadingLabel={loadingLabel}
          onChange={setSearchText}
        />
      )}

      <DashboardBody
        result={result}
        error={error}
        isSearching={isSearching}
        isLoading={isLoading}
        page={page}
        onRetry={refresh}
        onClearSearch={clearSearch}
        onPageChange={changePage}
      />
    </div>
  );
}

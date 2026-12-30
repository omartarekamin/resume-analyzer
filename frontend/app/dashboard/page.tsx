import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AppHeader } from './components/app-header';
import { DashboardLoading } from './components/dashboard-loading';
import { DashboardView } from './components/dashboard-view';
import { loadDashboardData } from './data';

export const metadata: Metadata = {
  title: 'Dashboard | Resume Analyzer',
};

interface DashboardPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function readParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
}

function parsePage(value: string): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
}

async function DashboardContent({
  searchParams,
}: {
  searchParams: DashboardPageProps['searchParams'];
}) {
  const resolvedParams = await searchParams;
  const q = readParam(resolvedParams.q).trim();
  const page = parsePage(readParam(resolvedParams.page));
  const { displayName, result, error } = await loadDashboardData({ q, page });

  return (
    <>
      <AppHeader userName={displayName} />
      <DashboardView result={result} error={error} q={q} page={page} />
    </>
  );
}

export default function DashboardPage({ searchParams }: DashboardPageProps) {
  return (
    <main className="aurora-page min-h-screen">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pt-4 pb-12 sm:px-6">
        <Suspense fallback={<DashboardLoading />}>
          <DashboardContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

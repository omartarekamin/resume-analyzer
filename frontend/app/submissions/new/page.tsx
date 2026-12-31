import { Suspense } from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AppHeader } from '@/components/app-header';
import { auth } from '@/lib/auth/server';
import { NewAnalysisLoading } from './components/new-analysis-loading';
import { NewAnalysisView } from './components/new-analysis-view';

export const metadata: Metadata = {
  title: 'New analysis | Resume Analyzer',
};

async function NewAnalysisContent() {
  const [{ data: sessionData }, { data: tokenData }] = await Promise.all([
    auth.getSession(),
    auth.token(),
  ]);
  if (!sessionData?.session || !tokenData?.token) {
    redirect('/login');
  }

  const displayName = sessionData.user.name?.trim() || sessionData.user.email;

  return (
    <>
      <AppHeader userName={displayName} active="new-analysis" />
      <NewAnalysisView />
    </>
  );
}

export default function NewAnalysisPage() {
  return (
    <main className="aurora-page min-h-screen">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 pt-4 pb-12 sm:px-6">
        <Suspense fallback={<NewAnalysisLoading />}>
          <NewAnalysisContent />
        </Suspense>
      </div>
    </main>
  );
}

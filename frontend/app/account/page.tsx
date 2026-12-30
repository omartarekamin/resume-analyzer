import { Suspense } from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AppHeader } from '@/components/app-header';
import { auth } from '@/lib/auth/server';
import { AccountLoading } from './components/account-loading';
import { AccountView } from './components/account-view';

export const metadata: Metadata = {
  title: 'Account | Resume Analyzer',
};

async function AccountContent() {
  const { data } = await auth.getSession();
  if (!data?.session) {
    redirect('/login');
  }

  const email = data.user.email;
  const displayName = data.user.name?.trim() || email;

  return (
    <>
      <AppHeader userName={displayName} active="account" />
      <AccountView email={email} />
    </>
  );
}

export default function AccountPage() {
  return (
    <main className="aurora-page min-h-screen">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 pt-4 pb-12 sm:px-6">
        <Suspense fallback={<AccountLoading />}>
          <AccountContent />
        </Suspense>
      </div>
    </main>
  );
}

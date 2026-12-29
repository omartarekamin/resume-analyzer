import { Suspense } from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SignOutButton } from '@/components/auth/sign-out-button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { auth } from '@/lib/auth/server';

export const metadata: Metadata = {
  title: 'Dashboard | Resume Analyzer',
};

async function DashboardContent() {
  const { data } = await auth.getSession();

  if (!data?.session) {
    redirect('/login');
  }

  return (
    <Card className="w-full max-w-md gap-6 rounded-3xl px-6 py-8 ring-0 shadow-2xl shadow-midnight/10 sm:px-8">
      <CardHeader className="gap-1.5 p-0">
        <CardTitle className="font-heading text-2xl font-semibold">Dashboard</CardTitle>
        <CardDescription>Signed in as {data.user.email}</CardDescription>
      </CardHeader>
      <SignOutButton />
    </Card>
  );
}

export default function DashboardPage() {
  return (
    <main className="aurora-page flex min-h-screen items-center justify-center px-4 py-10">
      <Suspense fallback={<Spinner className="size-6 text-muted-foreground" />}>
        <DashboardContent />
      </Suspense>
    </main>
  );
}

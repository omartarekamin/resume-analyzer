import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { Spinner } from '@/components/ui/spinner';
import { auth } from '@/lib/auth/server';

async function RedirectToStart() {
  let hasSession = false;

  try {
    const [{ data: sessionData }, { data: tokenData }] = await Promise.all([
      auth.getSession(),
      auth.token(),
    ]);
    hasSession = Boolean(sessionData?.session && tokenData?.token);
  } catch {
    hasSession = false;
  }

  redirect(hasSession ? '/dashboard' : '/login');
  return null;
}

export default function Home() {
  return (
    <main className="aurora-page flex min-h-screen items-center justify-center">
      <Suspense fallback={<Spinner className="size-6 text-muted-foreground" />}>
        <RedirectToStart />
      </Suspense>
    </main>
  );
}

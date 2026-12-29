'use client';

import { useState } from 'react';
import { CircleAlertIcon } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { authClient } from '@/lib/auth/client';
import { redirectToLogin } from '@/lib/auth/navigation';

export function SignOutButton() {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignOut() {
    setError(null);
    setIsPending(true);
    try {
      await authClient.signOut();
      // A full reload clears client state preserved by Activity for the signed-out user.
      redirectToLogin();
    } catch {
      setError('Could not sign out. Try again.');
      setIsPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
          <CircleAlertIcon aria-hidden="true" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <Button
        type="button"
        variant="outline"
        size="lg"
        disabled={isPending}
        onClick={handleSignOut}
        className="h-11 rounded-full"
      >
        {isPending ? (
          <>
            <Spinner data-icon="inline-start" />
            Signing out
          </>
        ) : (
          'Sign out'
        )}
      </Button>
    </div>
  );
}

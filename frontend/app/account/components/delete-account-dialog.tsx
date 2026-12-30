'use client';

import { useState, type FormEvent } from 'react';
import { CircleAlertIcon } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBackdrop,
  DialogDescription,
  DialogPortal,
  DialogPopup,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { ApiError, deleteAccount } from '@/lib/api-client';
import { authClient } from '@/lib/auth/client';
import { redirectToLogin } from '@/lib/auth/navigation';

const FALLBACK_ERROR_MESSAGE = 'Could not delete your account. Try again.';

function matchesEmail(confirmation: string, email: string): boolean {
  return confirmation.trim().toLowerCase() === email.trim().toLowerCase();
}

export function DeleteAccountDialog({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const isConfirmed = matchesEmail(confirmation, email);

  function handleOpenChange(nextOpen: boolean) {
    if (isPending) {
      return;
    }
    setOpen(nextOpen);
    if (!nextOpen) {
      setConfirmation('');
      setError(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isConfirmed || isPending) {
      return;
    }

    setError(null);
    setIsPending(true);

    try {
      const { data } = await authClient.getSession();
      const token = data?.session?.token;
      if (!token) {
        redirectToLogin();
        return;
      }

      await deleteAccount(token);
      try {
        await authClient.signOut();
      } catch {
        // The backend removes the auth user together with the account.
      }
      redirectToLogin();
    } catch (caughtError) {
      if (caughtError instanceof ApiError && caughtError.status === 401) {
        redirectToLogin();
        return;
      }
      setError(caughtError instanceof ApiError ? caughtError.message : FALLBACK_ERROR_MESSAGE);
      setIsPending(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="destructive"
        size="lg"
        onClick={() => setOpen(true)}
        className="h-11 rounded-full px-5 font-semibold"
      >
        Delete account
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogPortal>
          <DialogBackdrop />
          <DialogPopup>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <DialogTitle>Delete account</DialogTitle>
                <DialogDescription>
                  This permanently removes your account and all of its data:
                </DialogDescription>
              </div>

              <ul className="list-disc space-y-1 pl-5 text-sm text-foreground">
                <li>All submissions and their analysis results</li>
                <li>All uploaded resume files</li>
                <li>Your account and sign-in access</li>
              </ul>

              {error ? (
                <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
                  <CircleAlertIcon aria-hidden="true" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}

              <Field>
                <FieldLabel htmlFor="delete-account-confirmation">
                  Type {email} to confirm
                </FieldLabel>
                <Input
                  id="delete-account-confirmation"
                  name="delete-account-confirmation"
                  type="email"
                  autoComplete="off"
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                  className="h-11 rounded-xl border-transparent bg-muted px-3.5 text-base focus-visible:border-ring focus-visible:bg-card md:text-base"
                  disabled={isPending}
                />
              </Field>

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={isPending}
                  onClick={() => handleOpenChange(false)}
                  className="h-10 rounded-full px-4"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  size="lg"
                  disabled={!isConfirmed || isPending}
                  className="h-10 rounded-full px-4 font-semibold"
                >
                  {isPending ? (
                    <>
                      <Spinner data-icon="inline-start" />
                      Deleting account
                    </>
                  ) : (
                    'Delete account permanently'
                  )}
                </Button>
              </div>
            </form>
          </DialogPopup>
        </DialogPortal>
      </Dialog>
    </>
  );
}

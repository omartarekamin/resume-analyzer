'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { CircleAlertIcon, Trash2Icon } from 'lucide-react';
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
import { Spinner } from '@/components/ui/spinner';
import { ApiError, deleteSubmission } from '@/lib/api-client';
import { redirectToLogin } from '@/lib/auth/navigation';
import { getAccessToken } from '@/lib/auth/token';

const FALLBACK_ERROR_MESSAGE = 'Could not delete this submission. Try again.';

export function DeleteSubmissionDialog({
  submissionId,
  companyName,
}: {
  submissionId: string;
  companyName: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (isPending) {
      return;
    }
    setOpen(nextOpen);
    if (!nextOpen) {
      setError(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) {
      return;
    }

    setError(null);
    setIsPending(true);

    try {
      const token = await getAccessToken();
      if (!token) {
        redirectToLogin();
        return;
      }

      await deleteSubmission(submissionId, token);
      router.push('/dashboard');
      router.refresh();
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
        size="icon"
        aria-label="Delete submission"
        onClick={() => setOpen(true)}
        className="size-9 rounded-xl bg-raspberry/15 text-destructive hover:bg-raspberry/25"
      >
        <Trash2Icon className="size-4" aria-hidden="true" />
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogPortal>
          <DialogBackdrop />
          <DialogPopup>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <DialogTitle>Delete submission</DialogTitle>
                <DialogDescription>
                  This permanently removes the resume file and the analysis result for {companyName}
                  . This action cannot be undone.
                </DialogDescription>
              </div>

              {error ? (
                <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
                  <CircleAlertIcon aria-hidden="true" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}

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
                  disabled={isPending}
                  className="h-10 rounded-full px-4 font-semibold"
                >
                  {isPending ? (
                    <>
                      <Spinner data-icon="inline-start" />
                      Deleting submission
                    </>
                  ) : (
                    'Delete submission permanently'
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

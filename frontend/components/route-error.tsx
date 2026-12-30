'use client';

import { CircleAlertIcon } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export function RouteError({
  title,
  description,
  onReset,
}: {
  title: string;
  description: string;
  onReset: () => void;
}) {
  return (
    <main className="aurora-page flex min-h-screen items-center justify-center px-4 py-10">
      <Alert
        variant="destructive"
        className="w-full max-w-md gap-3 rounded-3xl border-0 bg-card p-6 shadow-2xl shadow-midnight/10"
      >
        <CircleAlertIcon aria-hidden="true" />
        <AlertDescription className="flex flex-col gap-3 text-foreground">
          <h1 className="font-heading text-xl font-semibold">{title}</h1>
          <p className="text-sm text-muted-foreground">{description}</p>
          <Button type="button" onClick={onReset} className="w-fit rounded-full">
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    </main>
  );
}

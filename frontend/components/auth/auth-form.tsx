'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CircleAlertIcon, FileTextIcon } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { authClient } from '@/lib/auth/client';
import {
  getAuthErrorMessage,
  validateAuthFields,
  type AuthMode,
  type FieldErrors,
} from '@/lib/auth/form';

const COPY: Record<
  AuthMode,
  {
    title: string;
    subtitle: string;
    submit: string;
    submitting: string;
    switchPrompt: string;
    switchLabel: string;
    switchHref: string;
  }
> = {
  login: {
    title: 'Welcome',
    subtitle: 'Log in to continue your job journey.',
    submit: 'Log in',
    submitting: 'Logging in',
    switchPrompt: 'New to Resume Analyzer?',
    switchLabel: 'Create an account',
    switchHref: '/sign-up',
  },
  'sign-up': {
    title: 'Create your account',
    subtitle: 'Sign up with email and password to get started.',
    submit: 'Sign up',
    submitting: 'Creating account',
    switchPrompt: 'Already have an account?',
    switchLabel: 'Log in',
    switchHref: '/login',
  },
};

export function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const copy = COPY[mode];
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  useEffect(() => {
    let cancelled = false;

    authClient
      .getSession()
      .then(({ data }) => {
        if (!cancelled && data?.session) {
          router.replace('/dashboard');
        }
      })
      .catch(() => {
        // Stay on the form when the existing session cannot be checked.
      });

    return () => {
      cancelled = true;
    };
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError(null);

    const validation = validateAuthFields(mode, email, password);

    if (!validation.success) {
      setFieldErrors(validation.fieldErrors);
      return;
    }

    setFieldErrors({});
    setIsPending(true);

    try {
      if (mode === 'login') {
        await authClient.signIn.email({
          email: validation.data.email,
          password: validation.data.password,
        });
      } else {
        const name = validation.data.email.split('@')[0] ?? validation.data.email;
        await authClient.signUp.email({
          email: validation.data.email,
          password: validation.data.password,
          name,
        });
      }
      setEmail('');
      setPassword('');
      setFieldErrors({});
      setAuthError(null);
      setIsPending(false);
      router.replace('/dashboard');
      router.refresh();
    } catch (error) {
      setAuthError(getAuthErrorMessage(error, mode));
      setIsPending(false);
    }
  }

  return (
    <main className="aurora-page flex min-h-screen items-center justify-center px-4 py-10">
      <Card className="w-full max-w-md gap-0 rounded-3xl px-6 py-8 ring-0 shadow-2xl shadow-midnight/10 sm:px-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-sea-green text-midnight">
              <FileTextIcon className="size-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold text-foreground">Resume Analyzer</span>
          </div>
          <div className="flex flex-col gap-1.5">
            <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground">
              {copy.title}
            </h1>
            <p className="text-sm text-muted-foreground">{copy.subtitle}</p>
          </div>
        </div>

        <form className="mt-7 flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
          {authError ? (
            <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
              <CircleAlertIcon aria-hidden="true" />
              <AlertDescription>{authError}</AlertDescription>
            </Alert>
          ) : null}

          <FieldGroup>
            <Field data-invalid={fieldErrors.email ? 'true' : undefined}>
              <FieldLabel htmlFor="email">Email</FieldLabel>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((current) => ({ ...current, email: undefined }));
                  }
                }}
                aria-invalid={fieldErrors.email ? 'true' : undefined}
                aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                className="h-11 rounded-xl border-transparent bg-muted px-3.5 text-base focus-visible:border-ring focus-visible:bg-card md:text-base"
                required
              />
              {fieldErrors.email ? (
                <FieldError id="email-error">{fieldErrors.email}</FieldError>
              ) : null}
            </Field>

            <Field data-invalid={fieldErrors.password ? 'true' : undefined}>
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder="Enter your password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((current) => ({ ...current, password: undefined }));
                  }
                }}
                aria-invalid={fieldErrors.password ? 'true' : undefined}
                aria-describedby={fieldErrors.password ? 'password-error' : undefined}
                className="h-11 rounded-xl border-transparent bg-muted px-3.5 text-base focus-visible:border-ring focus-visible:bg-card md:text-base"
                required
              />
              {fieldErrors.password ? (
                <FieldError id="password-error">{fieldErrors.password}</FieldError>
              ) : null}
            </Field>
          </FieldGroup>

          <Button
            type="submit"
            size="lg"
            disabled={isPending}
            className="h-11 w-full rounded-full bg-primary text-base font-semibold text-primary-foreground hover:bg-primary/90"
          >
            {isPending ? (
              <>
                <Spinner data-icon="inline-start" />
                {copy.submitting}
              </>
            ) : (
              copy.submit
            )}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          {copy.switchPrompt}{' '}
          <Link
            href={copy.switchHref}
            className="font-semibold text-foreground underline decoration-primary decoration-2 underline-offset-4 hover:text-cerulean"
          >
            {copy.switchLabel}
          </Link>
        </p>
      </Card>
    </main>
  );
}

import { z } from 'zod';

export type AuthMode = 'login' | 'sign-up';

const emailSchema = z
  .string()
  .trim()
  .min(1, 'Enter your email address.')
  .max(254, 'Email address is too long.')
  .email('Enter a valid email address.');

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password.'),
});

const signUpSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be at most 128 characters.'),
});

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'Incorrect email or password.',
  INVALID_PASSWORD: 'Incorrect email or password.',
  INVALID_CREDENTIALS: 'Incorrect email or password.',
  USER_ALREADY_EXISTS: 'An account with this email already exists. Log in instead.',
  EMAIL_ALREADY_EXISTS: 'An account with this email already exists. Log in instead.',
  INVALID_EMAIL: 'Enter a valid email address.',
  PASSWORD_TOO_SHORT: 'Password must be at least 8 characters.',
  PASSWORD_TOO_LONG: 'Password must be at most 128 characters.',
};

export type FieldErrors = {
  email?: string;
  password?: string;
};

export type AuthFormValidation =
  | {
      success: true;
      data: {
        email: string;
        password: string;
      };
    }
  | {
      success: false;
      fieldErrors: FieldErrors;
    };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getErrorBody(error: Record<string, unknown>): Record<string, unknown> | null {
  return isRecord(error.error) ? error.error : null;
}

function getErrorCode(
  error: Record<string, unknown>,
  body: Record<string, unknown> | null,
): string | undefined {
  if (typeof body?.code === 'string') return body.code;
  return typeof error.code === 'string' ? error.code : undefined;
}

function getErrorStatus(
  error: Record<string, unknown>,
  body: Record<string, unknown> | null,
): number | undefined {
  if (typeof body?.status === 'number') return body.status;
  return typeof error.status === 'number' ? error.status : undefined;
}

function getErrorMessage(
  error: Record<string, unknown>,
  body: Record<string, unknown> | null,
): string | null {
  if (typeof body?.message === 'string') return body.message;
  return typeof error.message === 'string' ? error.message : null;
}

export function getAuthErrorMessage(error: unknown, mode: AuthMode): string {
  const fallback =
    mode === 'login' ? 'Could not log in. Try again.' : 'Could not create your account. Try again.';

  if (!isRecord(error)) return fallback;

  const body = getErrorBody(error);
  const code = getErrorCode(error, body);

  if (code) {
    const mapped = AUTH_ERROR_MESSAGES[code];
    if (mapped) return mapped;
  }

  const status = getErrorStatus(error, body);

  if (status === 429) {
    return 'Too many attempts. Wait a moment and try again.';
  }

  const message = getErrorMessage(error, body);

  if (status !== undefined && status >= 400 && status < 500 && message && message.length <= 200) {
    return message;
  }

  return fallback;
}

export function validateAuthFields(
  mode: AuthMode,
  email: string,
  password: string,
): AuthFormValidation {
  const schema = mode === 'login' ? loginSchema : signUpSchema;
  const parsed = schema.safeParse({ email, password });

  if (parsed.success) {
    return { success: true, data: parsed.data };
  }

  const fieldErrors: FieldErrors = {};

  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (field === 'email' && !fieldErrors.email) {
      fieldErrors.email = issue.message;
    }
    if (field === 'password' && !fieldErrors.password) {
      fieldErrors.password = issue.message;
    }
  }

  return { success: false, fieldErrors };
}

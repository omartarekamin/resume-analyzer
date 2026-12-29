import { describe, expect, it } from 'vitest';
import { getAuthErrorMessage, validateAuthFields } from './form';

describe('validateAuthFields', () => {
  it('accepts valid login credentials and trims the email', () => {
    expect(validateAuthFields('login', '  user@example.com ', 'secret')).toEqual({
      success: true,
      data: { email: 'user@example.com', password: 'secret' },
    });
  });

  it('rejects an empty login form', () => {
    expect(validateAuthFields('login', '', '')).toEqual({
      success: false,
      fieldErrors: {
        email: 'Enter your email address.',
        password: 'Enter your password.',
      },
    });
  });

  it('rejects an invalid email address', () => {
    expect(validateAuthFields('login', 'not-an-email', 'secret')).toEqual({
      success: false,
      fieldErrors: { email: 'Enter a valid email address.' },
    });
  });

  it('rejects a too-long email address', () => {
    const longEmail = `${'a'.repeat(250)}@example.com`;

    expect(validateAuthFields('login', longEmail, 'secret')).toEqual({
      success: false,
      fieldErrors: { email: 'Email address is too long.' },
    });
  });

  it('accepts valid sign-up credentials', () => {
    expect(validateAuthFields('sign-up', 'new@example.com', 'password1')).toEqual({
      success: true,
      data: { email: 'new@example.com', password: 'password1' },
    });
  });

  it('rejects a short sign-up password', () => {
    expect(validateAuthFields('sign-up', 'new@example.com', 'short')).toEqual({
      success: false,
      fieldErrors: { password: 'Password must be at least 8 characters.' },
    });
  });

  it('rejects a too-long sign-up password', () => {
    expect(validateAuthFields('sign-up', 'new@example.com', 'a'.repeat(129))).toEqual({
      success: false,
      fieldErrors: { password: 'Password must be at most 128 characters.' },
    });
  });
});

describe('getAuthErrorMessage', () => {
  it('uses the mode-specific fallback for unknown errors', () => {
    expect(getAuthErrorMessage('boom', 'login')).toBe('Could not log in. Try again.');
    expect(getAuthErrorMessage(null, 'sign-up')).toBe('Could not create your account. Try again.');
  });

  it('maps known error codes from the response body', () => {
    expect(getAuthErrorMessage({ error: { code: 'INVALID_EMAIL_OR_PASSWORD' } }, 'login')).toBe(
      'Incorrect email or password.',
    );
    expect(getAuthErrorMessage({ error: { code: 'USER_ALREADY_EXISTS' } }, 'sign-up')).toBe(
      'An account with this email already exists. Log in instead.',
    );
  });

  it('maps known error codes from the error itself', () => {
    expect(getAuthErrorMessage({ code: 'PASSWORD_TOO_SHORT' }, 'sign-up')).toBe(
      'Password must be at least 8 characters.',
    );
    expect(getAuthErrorMessage({ code: 'UNKNOWN_CODE' }, 'login')).toBe(
      'Could not log in. Try again.',
    );
  });

  it('shows a rate-limit message for status 429', () => {
    expect(getAuthErrorMessage({ error: { status: 429 } }, 'login')).toBe(
      'Too many attempts. Wait a moment and try again.',
    );
    expect(getAuthErrorMessage({ status: 429 }, 'login')).toBe(
      'Too many attempts. Wait a moment and try again.',
    );
  });

  it('returns a short client error message for 4xx responses', () => {
    expect(
      getAuthErrorMessage({ error: { status: 400, message: 'Invalid request.' } }, 'login'),
    ).toBe('Invalid request.');
    expect(getAuthErrorMessage({ status: 418, message: 'Short and stout.' }, 'login')).toBe(
      'Short and stout.',
    );
  });

  it('falls back for long client messages and server errors', () => {
    expect(getAuthErrorMessage({ status: 400, message: 'x'.repeat(201) }, 'login')).toBe(
      'Could not log in. Try again.',
    );
    expect(getAuthErrorMessage({ status: 500, message: 'Server error.' }, 'login')).toBe(
      'Could not log in. Try again.',
    );
  });

  it('handles records with missing fields and non-record error bodies', () => {
    expect(getAuthErrorMessage({}, 'login')).toBe('Could not log in. Try again.');
    expect(getAuthErrorMessage({ error: 'bad', status: 400, message: 'Bad.' }, 'login')).toBe(
      'Bad.',
    );
  });
});

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getAccessToken: vi.fn(),
  signOut: vi.fn(),
  deleteAccount: vi.fn(),
  redirectToLogin: vi.fn(),
}));

vi.mock('@/lib/auth/client', () => ({
  authClient: {
    signOut: mocks.signOut,
  },
}));

vi.mock('@/lib/auth/token', () => ({
  getAccessToken: mocks.getAccessToken,
}));

vi.mock('@/lib/auth/navigation', () => ({
  redirectToLogin: mocks.redirectToLogin,
}));

vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>();
  return { ...actual, deleteAccount: mocks.deleteAccount };
});

import { ApiError } from '@/lib/api-client';
import { AccountView } from './account-view';

const EMAIL = 'user@example.com';
const CONFIRM_LABEL = `Type ${EMAIL} to confirm`;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getAccessToken.mockResolvedValue('jwt-token');
  mocks.signOut.mockResolvedValue({ data: null });
  mocks.deleteAccount.mockResolvedValue({ data: { deleted: true } });
});

afterEach(() => {
  cleanup();
});

async function openDialog() {
  render(<AccountView email={EMAIL} />);
  fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));
  await screen.findByRole('dialog');
  fireEvent.change(screen.getByLabelText(CONFIRM_LABEL), { target: { value: EMAIL } });
}

describe('AccountView', () => {
  it('shows the signed-in email, sign-out action and delete-account trigger', () => {
    const html = renderToStaticMarkup(<AccountView email={EMAIL} />);

    expect(html).toContain(EMAIL);
    expect(html).toContain('Sign out');
    expect(html).toContain('Delete account');
  });

  it('opens the confirmation dialog with the removed items listed', async () => {
    render(<AccountView email={EMAIL} />);

    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('All submissions and their analysis results');
    expect(dialog.textContent).toContain('All uploaded resume files');
    expect(dialog.textContent).toContain('Your account and sign-in access');
    expect(
      screen.getByRole('button', { name: 'Delete account permanently' }).hasAttribute('disabled'),
    ).toBe(true);
  });

  it('keeps delete disabled until the exact account email is typed', async () => {
    render(<AccountView email={EMAIL} />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));
    await screen.findByRole('dialog');

    const confirmButton = screen.getByRole('button', { name: 'Delete account permanently' });
    const input = screen.getByLabelText(CONFIRM_LABEL);

    fireEvent.change(input, { target: { value: 'other@example.com' } });
    expect(confirmButton.hasAttribute('disabled')).toBe(true);

    fireEvent.change(input, { target: { value: ` ${EMAIL.toUpperCase()} ` } });
    expect(confirmButton.hasAttribute('disabled')).toBe(false);
  });

  it('calls the delete endpoint, signs out and redirects to login', async () => {
    await openDialog();

    fireEvent.click(screen.getByRole('button', { name: 'Delete account permanently' }));

    await waitFor(() => {
      expect(mocks.deleteAccount).toHaveBeenCalledWith('jwt-token');
    });
    expect(mocks.signOut).toHaveBeenCalledOnce();
    expect(mocks.redirectToLogin).toHaveBeenCalledOnce();
  });

  it('redirects to login when sign-out fails after deletion', async () => {
    mocks.signOut.mockRejectedValue(new Error('session already removed'));
    await openDialog();

    fireEvent.click(screen.getByRole('button', { name: 'Delete account permanently' }));

    await waitFor(() => {
      expect(mocks.redirectToLogin).toHaveBeenCalledOnce();
    });
  });

  it('shows a clear error and keeps the user signed in when deletion fails', async () => {
    mocks.deleteAccount.mockRejectedValue(
      new ApiError(500, 'INTERNAL_ERROR', 'Could not delete your account. Try again.'),
    );
    await openDialog();

    fireEvent.click(screen.getByRole('button', { name: 'Delete account permanently' }));

    expect(await screen.findByText('Could not delete your account. Try again.')).toBeTruthy();
    expect(mocks.signOut).not.toHaveBeenCalled();
    expect(mocks.redirectToLogin).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: 'Delete account permanently' }).hasAttribute('disabled'),
    ).toBe(false);
  });

  it('uses a fallback message for unexpected deletion errors', async () => {
    mocks.deleteAccount.mockRejectedValue(new Error('network failed'));
    await openDialog();

    fireEvent.click(screen.getByRole('button', { name: 'Delete account permanently' }));

    expect(await screen.findByText('Could not delete your account. Try again.')).toBeTruthy();
  });

  it('redirects to login when the access token is missing', async () => {
    mocks.getAccessToken.mockResolvedValue(null);
    await openDialog();

    fireEvent.click(screen.getByRole('button', { name: 'Delete account permanently' }));

    await waitFor(() => {
      expect(mocks.redirectToLogin).toHaveBeenCalledOnce();
    });
    expect(mocks.deleteAccount).not.toHaveBeenCalled();
  });

  it('redirects to login when the delete request returns unauthorized', async () => {
    mocks.deleteAccount.mockRejectedValue(new ApiError(401, 'UNAUTHORIZED', 'Session expired.'));
    await openDialog();

    fireEvent.click(screen.getByRole('button', { name: 'Delete account permanently' }));

    await waitFor(() => {
      expect(mocks.redirectToLogin).toHaveBeenCalledOnce();
    });
    expect(mocks.signOut).not.toHaveBeenCalled();
  });

  it('clears the confirmation when the dialog is cancelled', async () => {
    render(<AccountView email={EMAIL} />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));
    await screen.findByRole('dialog');
    fireEvent.change(screen.getByLabelText(CONFIRM_LABEL), { target: { value: EMAIL } });

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));
    expect(await screen.findByLabelText(CONFIRM_LABEL)).toHaveProperty('value', '');
  });
});

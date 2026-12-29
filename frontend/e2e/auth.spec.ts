import { expect, test } from '@playwright/test';

test('login page validates empty fields', async ({ page }) => {
  await page.goto('/login');

  await expect(page.getByRole('heading', { name: 'Welcome' })).toBeVisible();

  await page.getByRole('button', { name: 'Log in' }).click();

  await expect(page.getByText('Enter your email address.')).toBeVisible();
  await expect(page.getByText('Enter your password.')).toBeVisible();
});

test('opens the sign-up page from login', async ({ page }) => {
  await page.goto('/login');

  await page.getByRole('link', { name: 'Create an account' }).click();

  await expect(page).toHaveURL('/sign-up');
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
});

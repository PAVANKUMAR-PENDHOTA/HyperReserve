import { test, expect } from '@playwright/test';

test('login page is mobile-friendly and exposes accessible fields', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: /Sign in to your workspace/i })).toBeVisible();
  await expect(page.getByLabel('Email address')).toBeVisible();
  await expect(page.getByLabel('Password')).toBeVisible();
  const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(horizontalOverflow).toBe(false);
});

test('anonymous user cannot enter the authenticated dashboard', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login$/);
});

test('registration explains customer-only account creation', async ({ page }) => {
  await page.goto('/register');
  await expect(page.getByRole('heading', { name: /Create your account/i })).toBeVisible();
  await expect(page.getByText(/Registration creates a CUSTOMER account/i)).toBeVisible();
  await expect(page.locator('input[autocomplete="new-password"]')).toHaveAttribute('minlength', '12');
});

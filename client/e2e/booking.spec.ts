import { test, expect } from '@playwright/test';

const email = process.env.E2E_CUSTOMER_EMAIL;
const password = process.env.E2E_CUSTOMER_PASSWORD;
const eventId = process.env.E2E_EVENT_ID;
const isMock = (process.env.E2E_PAYMENT_PROVIDER || 'mock') === 'mock';

test('real backend customer can reserve an available seat with mock payment', async ({ page }) => {
  test.skip(!email || !password || !eventId || !isMock, 'Set E2E_CUSTOMER_EMAIL, E2E_CUSTOMER_PASSWORD, E2E_EVENT_ID and use mock payment to run live booking E2E.');
  test.setTimeout(90000);
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email!);
  await page.getByLabel('Password').fill(password!);
  await page.getByRole('button', { name: /Sign in/i }).click();
  await expect(page).toHaveURL(/dashboard|events/);
  await page.goto(`/events/${eventId}`);
  const availableSeat = page.locator('[role="button"][aria-label*="AVAILABLE"]').first();
  await expect(availableSeat).toBeVisible({ timeout: 20000 });
  await availableSeat.click();
  await page.getByRole('button', { name: /Hold seats & continue/i }).click();
  await expect(page.getByRole('heading', { name: /Complete your reservation|Payment setup needs a retry/i })).toBeVisible({ timeout: 20000 });
  if (await page.getByRole('button', { name: /Retry payment setup/i }).count()) {
    await page.getByRole('button', { name: /Retry payment setup/i }).click();
    await expect(page.getByRole('heading', { name: /Complete your reservation/i })).toBeVisible({ timeout: 20000 });
  }
  await page.getByRole('button', { name: /Complete test payment/i }).click();
  await expect(page.getByRole('heading', { name: /Reservation confirmed/i })).toBeVisible({ timeout: 30000 });
});

import { expect, test } from '@playwright/test';

const HAS_LIVE_SUPABASE = Boolean(
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY && process.env.E2E_LIVE,
);

test.describe('Review journey', () => {
  test.skip(!HAS_LIVE_SUPABASE, 'Requires live local Supabase stack (E2E_LIVE=1)');

  test('opens Today queue, records Good attempt, and displays confirmed due date', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('alice@example.test');
    await page.getByLabel('Password').fill('Test1234!');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.goto('/app/today');

    await page.getByRole('button', { name: 'Record attempt' }).first().click();
    await page.getByRole('radio', { name: /Good/i }).click();
    await page.getByRole('button', { name: 'Save attempt' }).click();

    await expect(page.getByText(/Attempt recorded \(Good\)/i)).toBeVisible();
    await expect(page.getByText(/Scheduled: next review in/i)).toBeVisible();
  });
});

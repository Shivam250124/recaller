import { expect, test } from '@playwright/test';

const HAS_LIVE_SUPABASE = Boolean(
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY && process.env.E2E_LIVE,
);

test.describe('Roadmap import flow', () => {
  test.skip(!HAS_LIVE_SUPABASE, 'Requires live local Supabase stack (E2E_LIVE=1)');

  test('pastes list, toggles leading-number mode, edits title, and saves', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('alice@example.test');
    await page.getByLabel('Password').fill('Test1234!');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/app/);

    await page.goto('/app/roadmaps/new');
    await page.getByRole('tab', { name: 'Import' }).click();
    await page.getByLabel('Roadmap name').fill(`E2E Import ${Date.now()}`);
    await page.getByLabel('Paste problem list').fill('# Arrays\n1. Two Sum\n- 3Sum');
    await page.getByRole('button', { name: 'Preview import' }).click();

    await expect(page.getByLabel(/Leading numbers are LeetCode problem IDs/i)).toBeChecked();
    await page.getByLabel(/Leading numbers are LeetCode problem IDs/i).uncheck();
    await page.getByRole('button', { name: 'Save roadmap' }).click();

    await expect(page).toHaveURL(/\/app\/roadmaps\/[0-9a-f-]+/);
    await expect(page.getByText('Two Sum')).toBeVisible();
  });
});

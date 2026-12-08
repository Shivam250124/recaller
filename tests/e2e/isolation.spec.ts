import { expect, test } from '@playwright/test';

const HAS_LIVE_SUPABASE = Boolean(
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY && process.env.E2E_LIVE,
);

test.describe('Tenant isolation UI', () => {
  test.skip(!HAS_LIVE_SUPABASE, 'Requires live local Supabase stack (E2E_LIVE=1)');

  test('Bob visiting Alice roadmap UUID renders the same NotFound page as an absent UUID', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('bob@example.test');
    await page.getByLabel('Password').fill('Test1234!');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await page.goto('/app/roadmaps/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    await expect(page.getByText("We couldn't find that.")).toBeVisible();

    await page.goto('/app/roadmaps/99999999-9999-4999-8999-999999999999');
    await expect(page.getByText("We couldn't find that.")).toBeVisible();
  });
});

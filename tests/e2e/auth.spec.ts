import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Public routes, accessibility & responsive layout', () => {
  for (const path of ['/', '/login', '/signup', '/forgot-password']) {
    test(`renders ${path} without serious/critical axe issues or 360px overflow`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto(path);
      await expect(page.locator('body')).toBeVisible();

      const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(hasHorizontalOverflow).toBe(false);

      const axeResults = await new AxeBuilder({ page }).analyze();
      const seriousOrCritical = axeResults.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical',
      );
      expect(seriousOrCritical).toEqual([]);
    });
  }

  test('redirects unauthenticated visit to /app/today to /login?redirectTo=...', async ({
    page,
  }) => {
    await page.goto('/app/today');
    await expect(page).toHaveURL(/\/login\?redirectTo=%2Fapp%2Ftoday/);
  });
});

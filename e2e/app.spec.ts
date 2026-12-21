import { expect, test } from '@playwright/test';

test('shows the configured login or honest setup state', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Tchat/);
  const setupHeading = page.getByRole('heading', { name: 'One small setup step' });
  if (await setupHeading.count()) {
    await expect(setupHeading).toBeVisible();
    await expect(page.getByRole('link', { name: 'See setup instructions' })).toHaveAttribute(
      'href',
      'https://supabase.com/dashboard',
    );
    return;
  }
  await expect(page.getByRole('textbox', { name: 'Email address' })).toBeVisible();
});

test('shows the PWA update prompt when a new worker is ready', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('tchat:need-refresh')));
  await expect(page.locator('.pwa-controls')).toBeVisible();
  await expect(page.locator('.pwa-controls button')).toBeVisible();
});

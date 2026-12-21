import { expect, test } from '@playwright/test';

test('shows Tchat setup instructions when Supabase is not configured', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Tchat/);
  await expect(page.getByRole('heading', { name: 'One small setup step' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'See setup instructions' })).toHaveAttribute(
    'href',
    'https://supabase.com/dashboard',
  );
});

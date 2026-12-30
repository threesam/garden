import { expect, test } from '@playwright/test';

test.skip(({ isMobile }) => isMobile, 'keyboard behaviour; Safari on a phone skips links on Tab');

test('an open menu keeps Tab off the page it covers', async ({ page }) => {
  await page.goto('/thoughts');
  const menu = page.getByRole('button', { name: 'Menu' });
  const firstCard = page.locator('[data-thought-cards] a').first();
  // hydrated once the coin answers
  await expect(async () => {
    await menu.press('Enter');
    await expect(menu).toHaveAttribute('aria-expanded', 'true', { timeout: 500 });
  }).toPass();

  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'go home' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(firstCard).not.toBeFocused();

  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(firstCard).toBeFocused();
});

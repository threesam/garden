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

test('a thoughts card turns over for the keyboard, not only the mouse', async ({ page }) => {
  await page.goto('/thoughts');
  const card = page.locator('[data-thought-cards] a').first();
  await page.getByRole('button', { name: 'Menu' }).focus();
  await page.keyboard.press('Tab');
  await expect(card).toBeFocused();
  await expect(card.locator('.group-hover\\:bg-coin').locator('..')).toHaveCSS(
    'transform',
    'matrix3d(-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1)',
  );
});

test('the menu can stop everything that moves, and remembers it', async ({ page }) => {
  await page.goto('/');
  const strip = page.locator('[data-gallery-strip] > div');
  const travel = async () => {
    const before = await strip.getAttribute('style');
    await page.waitForTimeout(400);
    return (await strip.getAttribute('style')) !== before;
  };
  await expect.poll(travel).toBe(true);

  const menu = page.getByRole('button', { name: 'Menu' });
  await menu.press('Enter');
  await page.getByRole('button', { name: 'pause motion' }).press('Enter');
  await expect.poll(travel).toBe(false);

  await page.reload();
  await expect(strip).toHaveAttribute('style', /translate3d/);
  expect(await travel()).toBe(false);

  await menu.press('Enter');
  await page.getByRole('button', { name: 'play motion' }).press('Enter');
  await expect.poll(travel).toBe(true);
});

import { test, expect, type Page } from '@playwright/test';
import { LINKEDIN, PROFILES, PYRE_LINKS, PYRE_URL, SIXTOM_URL } from '../src/lib/links';
import { trackCalls } from './umami';

// /links: the one link in Sam's social bios (#331).

const canvases = (page: Page) =>
  page
    .locator('.links canvas')
    .evaluateAll((all) => all.map((c) => (c as HTMLCanvasElement).toDataURL()));

test('with scripts off, every link and every still picture is there', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/links');
  const hrefs = await page
    .locator('.links a')
    .evaluateAll((all) => all.map((a) => a.getAttribute('href')));
  const listed = [LINKEDIN, ...PROFILES, ...PYRE_LINKS].map((link) => link.href);
  expect(hrefs.sort()).toEqual(['/', PYRE_URL, SIXTOM_URL, ...listed].sort());
  for (const link of await page.locator('.links a').all()) await expect(link).toBeVisible();
  for (const image of await page.locator('.links img').all()) await expect(image).toBeVisible();
  await context.close();
});

// The page ships each logo's font with only the letters it uses.
test('the two logos say what their fonts can spell', async ({ page }) => {
  await page.goto('/links');
  await expect(page.getByRole('heading')).toHaveText([/^threesam/, 'pyre divers', /SIXTOM$/]);
});

test('a stone opens its own link, not the card under it', async ({ page }) => {
  await page.goto('/links');
  for (const { label } of PYRE_LINKS) {
    const stone = page.getByRole('link', { name: `pyre divers on ${label}`, exact: true });
    await stone.click({ trial: true });
  }
});

test('nothing sticks out sideways on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/links');
  const { inside, screen } = await page.evaluate(() => ({
    inside: document.documentElement.scrollWidth,
    screen: document.documentElement.clientWidth,
  }));
  expect(inside).toBe(screen);
});

test('the sketches move', async ({ page }) => {
  await page.goto('/links');
  await expect(page.locator('.scene[data-lit]')).toBeVisible();
  const dots = page.locator('.sixtom canvas');
  await dots.scrollIntoViewIfNeeded();
  const frame = () => dots.evaluate((c) => (c as HTMLCanvasElement).toDataURL());
  const first = await frame();
  await expect.poll(frame).not.toBe(first);
});

test('the sketches hold still under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/links');
  await expect(page.locator('.scene[data-lit]')).toBeVisible();
  await page.waitForTimeout(300);
  const first = await canvases(page);
  await page.waitForTimeout(500);
  expect(await canvases(page)).toEqual(first);
});

test('leaving through a card, a stone or the button is counted', async ({ page, context }) => {
  const calls = await trackCalls(page);
  await context.route(/pyredivers\.com|spotify\.com|linkedin\.com/, (route) => route.abort());
  await page.goto('/links');
  for (const name of ['listen to pyre divers', 'pyre divers on Spotify', 'connect on LinkedIn']) {
    await page.getByRole('link', { name, exact: true }).click({ position: { x: 12, y: 12 } });
  }
  const left = async () =>
    (await calls()).filter(([name]) => name === 'outbound-click').map(([, data]) => data);
  await expect.poll(left).toHaveLength(3);
});

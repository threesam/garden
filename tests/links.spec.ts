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

test('going back by keyboard never lands on a link under another card', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 640, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/links');
  // Safari's plain Tab skips links
  const back = browserName === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab';
  await page.getByRole('link', { name: 'connect on LinkedIn' }).focus();
  for (const link of (await page.locator('main a').all()).reverse()) {
    await page.keyboard.press(back);
    await expect(link).toBeFocused();
    const seen = await link.evaluate((a) => {
      const { x, y, width, height } = a.getBoundingClientRect();
      return a.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    });
    expect(seen).toBe(true);
  }
});

test('the still fire stays up while the graphics context is gone', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/links');
  const lit = page.locator('.scene[data-lit]');
  await expect(lit).toBeVisible();
  const fire = page.locator('.scene canvas').first();
  const context = await fire.evaluateHandle((c) =>
    (c as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context')!,
  );
  await context.evaluate((c) => { c.loseContext(); });
  await expect(lit).toHaveCount(0);
  await page.setViewportSize({ width: 500, height: 700 });
  await page.waitForTimeout(200);
  await expect(lit).toHaveCount(0);
  await context.evaluate((c) => { c.restoreContext(); });
  await expect(lit).toBeVisible();
});

test('nothing sticks out sideways or overlaps on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/links');
  const stones = await page
    .locator('.stones a')
    .evaluateAll((all) => all.map((a) => a.getBoundingClientRect()).map(({ left, right }) => ({ left, right })));
  stones.slice(1).forEach(({ left }, i) => { expect(left).toBeGreaterThanOrEqual(stones[i]!.right - 0.5); });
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
  // twice, as the first change could be the canvas going from blank to drawn
  for (let i = 0; i < 2; i++) {
    const before = await frame();
    await expect.poll(frame).not.toBe(before);
  }
});

test('the sketches hold still under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/links');
  await expect(page.locator('.scene[data-lit]')).toBeVisible();
  const dotsDrawn = () =>
    page.locator('.sixtom canvas').evaluate((c) => {
      const { width, height } = c as HTMLCanvasElement;
      const pixels = (c as HTMLCanvasElement).getContext('2d')!.getImageData(0, 0, width, height);
      return pixels.data.some((value) => value > 0);
    });
  await expect.poll(dotsDrawn).toBe(true);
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

// Makes the pictures for /links from the running page, so they match what it
// draws: the two campfire stills (shown until scripts run) and the share image.
// Run it again after changing campfire.ts, campfire-scene.ts or the cards:
//   pnpm build && pnpm preview, then in another terminal: node scripts/links-art.mjs
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const url = `${process.argv[2] ?? 'http://localhost:3000'}/links?test`;
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'],
});

async function open(width, height, deviceScaleFactor) {
  // reduced motion holds every sketch on one frame
  const viewport = { width, height };
  const context = await browser.newContext({ viewport, deviceScaleFactor, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(url);
  await page.waitForSelector('.scene[data-lit]');
  await page.evaluate(() => document.fonts.ready);
  return page;
}

// The still's box in +page.svelte: 1.6u wide, 1.2u high, ground 0.7u down. Here
// u is 500. The window's width picks the phone or the desktop spacing.
async function still(windowWidth, file) {
  const page = await open(windowWidth, 900, 1.4);
  await page.addStyleTag({
    content: `
      html, body, body * { background: none !important; }
      body * { visibility: hidden; }
      .scene { position: fixed !important; inset: 0 auto auto 0 !important; width: 800px; height: 600px;
        --wide: 1.6; --base: ${0.7 / 1.2}; }
      .card { container-type: normal !important; overflow: visible !important; position: static !important; }
      .scene canvas { visibility: visible !important; }`,
  });
  await page.waitForTimeout(500);
  const png = await page.screenshot({
    omitBackground: true,
    clip: { x: 0, y: 0, width: 800, height: 600 },
  });
  await sharp(png).webp({ quality: 82 }).toFile(`static/assets/links/${file}`);
}

async function shareImage() {
  const page = await open(1200, 630, 1);
  await page.addStyleTag({
    content: `
      .links { --pad: 36px !important; }
      .links main { padding-top: 36px !important; }
      .links .card { height: 558px !important; }
      .links footer, .links .go { display: none !important; }`,
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'static/og/links.png' });
}

await Promise.all([still(800, 'campfire.webp'), still(1280, 'campfire-wide.webp'), shareImage()]);
await browser.close();

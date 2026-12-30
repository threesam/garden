<script lang="ts">
  // The one link in Sam's bios (#331). Three cards and a footer; what they link
  // to lives in links.ts. Everything here is plain HTML and works with scripts
  // off. The portrait and the fire draw over stills; without scripts the SIXTOM
  // card is plain dark.
  import SeoHead from '#lib/components/SeoHead.svelte';
  import MotionToggle from '#lib/components/frame/MotionToggle.svelte';
  import WordmarkGlyph from '#lib/components/frame/WordmarkGlyph.svelte';
  import { campfire } from '#lib/components/canvas/actions/campfire.js';
  import { goldDots } from '#lib/components/canvas/actions/gold-dots.js';
  import { voronoiDrift } from '#lib/components/canvas/actions/voronoi-drift.js';
  import { whenIdle } from '#lib/components/canvas/actions/while-visible.js';
  import { LOGS, NECK, STONES } from '#lib/campfire-scene.js';
  import { LINKEDIN, PROFILES, PYRE_LINKS, PYRE_URL, SIXTOM_URL } from '#lib/links.js';
  import { PHOSPHOR, type PhosphorIcon } from '#lib/phosphor.js';
  import { profilePageNode } from '#lib/seo.js';
  import { LETTERS, letterAdvanceEm } from '#lib/wordmark.js';

  const wordmarkEm = LETTERS.reduce((sum, letter) => sum + letterAdvanceEm(letter), 0);

  const HEADS = [
    { src: '/assets/links/sit-sam.webp', w: 204, h: 240, alt: 'sam in a cap' },
    { src: '/assets/links/sit-steve.webp', w: 219, h: 240, alt: 'steve in sunglasses, laughing' },
  ];
  const sitters = LOGS.map((log, i) => ({
    ...HEADS[i]!, // one head for each of the two logs
    dx: log.dx,
    y: log.cy - log.ry - NECK,
    size: log.head,
  }));
  const stones = PYRE_LINKS.slice(0, STONES.length).map((link, i) => ({ link, at: STONES[i]! }));
</script>

{#snippet icon(name: PhosphorIcon)}
  <svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d={PHOSPHOR[name]} /></svg>
{/snippet}

<SeoHead
  title="links"
  description="Everything Sam makes, in one place: threesam, the pyre divers podcast, SIXTOM and where to follow along."
  canonical="/links"
  ogImage="/og/links.png"
  ogImageAlt="three cards on yellow: a portrait of Sam in grey cells, Sam and Steve by a campfire, and SIXTOM in gold dots"
  schema={profilePageNode({ path: '/links', name: 'links — threesam' })}
/>

<div class="links">
  <main>
    <article class="card self">
      <img
        class="art"
        src="/assets/links/self-cells.webp"
        width="860"
        height="1864"
        alt="portrait of sam broken into grey voronoi cells"
        fetchpriority="high"
      />
      <canvas class="art" aria-hidden="true" {@attach whenIdle(voronoiDrift('/assets/links/self-photo.webp'))}></canvas>
      <h1 style:--em={wordmarkEm}>
        <span class="sr-only">threesam</span>{#each LETTERS as letter (letter.x0)}<WordmarkGlyph {letter} />{/each}
      </h1>
      <a class="go" href="/" aria-label="open threesam.com">{@render icon('arrow-up-right')}</a>
    </article>

    <article class="card pyre">
      <div class="scene" {@attach whenIdle(campfire)}>
        <picture>
          <source media="(min-width: 900px)" srcset="/assets/links/campfire-wide.webp" />
          <img class="still" src="/assets/links/campfire.webp" width="1120" height="840" alt="" />
        </picture>
        <canvas aria-hidden="true"></canvas>
        <canvas aria-hidden="true"></canvas>
        {#each sitters as { src, w, h, alt, dx, y, size } (src)}
          <img class="head" {src} width={w} height={h} {alt} style:--dx={dx} style:--y={y} style:--size={size} />
        {/each}
      </div>
      <h2 class="pyre-title">pyre divers</h2>
      <a class="go" href={PYRE_URL} target="_blank" rel="noopener" aria-label="listen to pyre divers">
        {@render icon('arrow-up-right')}
      </a>
      <ul class="stones">
        {#each stones as { link, at } (link.href)}
          <li style:--dx={at.dx} style:--y={at.cy}>
            <a href={link.href} target="_blank" rel="noopener" aria-label="pyre divers on {link.label}">
              {@render icon(link.icon)}
            </a>
          </li>
        {/each}
      </ul>
    </article>

    <article class="card sixtom">
      <canvas class="art" aria-hidden="true" {@attach goldDots}></canvas>
      <h2 class="sixtom-title"><span class="sr-only">SIXTOM</span><span aria-hidden="true">SIX<b>TO</b>M</span></h2>
      <a class="go" href={SIXTOM_URL} target="_blank" rel="noopener" aria-label="work with me at SIXTOM">
        {@render icon('arrow-up-right')}
      </a>
    </article>
  </main>

  <footer>
    <div>
      <p>out here building code, content, and kids</p>
      <MotionToggle class="mt-1.5 text-sm" />
    </div>
    <a class="connect" href={LINKEDIN.href} target="_blank" rel="noopener">
      connect on LinkedIn{@render icon(LINKEDIN.icon)}
    </a>
    <ul class="profiles">
      {#each PROFILES as { label, href, icon: name } (href)}
        <li><a {href} rel="noopener" aria-label={label} title={label}>{@render icon(name)}</a></li>
      {/each}
    </ul>
  </footer>
</div>

<style>
  /* Only the letters of the two logos: see tests/links.spec.ts if one changes. */
  @font-face {
    font-family: 'Pyre title';
    src: url('../../lib/fonts/pyre-title.woff2') format('woff2');
    font-display: swap;
  }
  @font-face {
    font-family: 'Sixtom logo';
    src: url('../../lib/fonts/sixtom-logo.woff2') format('woff2');
    font-weight: 800;
    font-display: swap;
  }

  .links {
    --pad: 16px;
    --inset: 22px;
    min-height: 100dvh;
    background: var(--coin);
    color: var(--black);
    font-weight: 500;
  }
  main {
    display: grid;
    gap: 18px;
    padding: 12px var(--pad) 0;
  }

  /* Cards stack as you scroll on a phone, each a little lower than the last.
     Inside one: art 0, shade 1, title and link 2, the links on the stones 3. */
  .card {
    position: sticky;
    top: var(--stuck-at, 10px);
    isolation: isolate;
    container-type: inline-size;
    overflow: hidden;
    height: 80svh;
    min-height: 480px;
    padding: var(--inset);
    border-radius: 28px;
    background: var(--ground);
    color: var(--white);
  }
  .card:nth-child(2) {
    --stuck-at: 20px;
  }
  .card:nth-child(3) {
    --stuck-at: 30px;
  }
  /* keeps the title and the arrow readable over moving art */
  .card::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 1;
    pointer-events: none;
    background:
      var(--shade, none),
      radial-gradient(
        circle at 100% 100%,
        color-mix(in srgb, var(--ground) 92%, transparent) 40px,
        color-mix(in srgb, var(--ground) 0%, transparent) 170px
      );
  }
  .art {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    max-width: none;
    object-fit: cover;
    object-position: 50% 55%;
  }
  h1,
  h2 {
    position: relative;
    z-index: 2;
  }

  /* The whole card is the link; the arrow says so. */
  .go {
    position: absolute;
    inset: 0;
    z-index: 2;
    display: grid;
    place-items: end;
    padding: 14px;
    border-radius: inherit;
  }
  .go svg {
    width: 34px;
    height: 34px;
    transition: transform 0.2s;
  }
  .go:active svg {
    transform: translateY(1px);
  }
  a:focus-visible {
    outline: 3px solid currentColor;
    outline-offset: 3px;
  }
  .go:focus-visible {
    outline-offset: -9px;
  }

  /* These two hold their name in the middle, over a soft dark patch. */
  .self,
  .sixtom {
    --shade: radial-gradient(
      85% 34% at 50% 50%,
      color-mix(in srgb, var(--ground) 82%, transparent),
      color-mix(in srgb, var(--ground) 62%, transparent) 45%,
      color-mix(in srgb, var(--ground) 0%, transparent)
    );
    display: grid;
    place-items: center;
  }
  .self {
    --ground: var(--black);
  }
  /* The portrait fades out before its own edges, so it runs past the card. */
  .self .art {
    inset: -12%;
    width: 124%;
    height: 124%;
  }
  .self canvas {
    opacity: 0;
    transition: opacity 0.5s;
  }
  .self h1 {
    font-size: calc(min(100cqi, 300px) / var(--em));
    line-height: 1;
    white-space: nowrap;
  }

  .pyre {
    --ground: #10120a;
    /* The scene, for the CSS below and for campfire.ts: where the ground is,
       how wide the stones and the logs are set, how much fits across. */
    --base: 0.775;
    --ring: 1.2;
    --seat: 0.84;
    --wide: 0.7;
    --u: min(100cqh, 100cqw / var(--wide));
  }
  .pyre-title {
    font: 400 min(15.6cqi, 58px) / 1 'Pyre title', var(--font-sans);
    white-space: nowrap;
  }
  .scene,
  .stones {
    position: absolute;
    inset: 0;
    container-type: size;
  }
  .scene canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .still {
    position: absolute;
    left: calc(50% - 0.8 * var(--u));
    top: calc(var(--base) * 100% - 0.7 * var(--u));
    width: calc(1.6 * var(--u));
    max-width: none;
    height: auto;
  }
  .scene:global([data-lit]) .still,
  .scene:not(:global([data-lit])) canvas {
    visibility: hidden;
  }
  .head {
    position: absolute;
    left: calc(50% + var(--dx) * var(--seat) * var(--u));
    top: calc(var(--base) * 100% + var(--y) * var(--u));
    width: auto;
    max-width: none;
    height: calc(var(--size) * var(--u));
    translate: -50% -100%;
    filter: sepia(0.4) saturate(0.85) brightness(0.88);
  }
  .head:last-child {
    scale: -1 1;
  }
  .stones {
    z-index: 3;
    pointer-events: none;
  }
  .stones li {
    position: absolute;
    left: calc(50% + var(--dx) * var(--ring) * var(--u));
    top: calc(var(--base) * 100% + var(--y) * var(--ring) * var(--u));
    translate: -50% -50%;
  }
  .stones a {
    display: grid;
    place-items: center;
    /* 0.053 is the closest two stones get, so neighbours never overlap */
    width: min(32px, 0.053 * var(--ring) * var(--u));
    height: 44px;
    color: #f5c86a;
    pointer-events: auto;
  }
  .stones svg {
    width: 19px;
    height: 19px;
  }

  .sixtom {
    --ground: #0a0a0a;
  }
  .sixtom-title {
    font: 800 clamp(48px, 14vw, 60px) / 1 'Sixtom logo', var(--font-sans);
    letter-spacing: 0.08em;
  }
  .sixtom-title span:last-child {
    display: inline-flex;
    align-items: center;
  }
  .sixtom-title b {
    margin: 0 0.1em 0 0.02em;
    padding: 0.06em 0.06em 0.06em 0.14em;
    background: #f7f7f7;
    color: #0a0a0a;
    font-weight: 800;
  }

  footer {
    position: relative;
    display: grid;
    gap: 18px;
    padding: 34px var(--pad) 40px;
  }
  footer p {
    font-size: 20px;
    line-height: 1.3;
  }
  .connect {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 52px;
    padding: 0 18px;
    border-radius: 14px;
    background: var(--black);
    color: var(--white);
    font-weight: 650;
    white-space: nowrap;
    transition: transform 0.15s;
  }
  .connect:active {
    transform: translateY(1px);
  }
  .connect:focus-visible {
    outline-color: var(--black);
  }
  .connect svg {
    width: 1.4em;
    height: 1.4em;
    transition: transform 0.2s;
  }
  .profiles {
    display: flex;
    justify-content: space-between;
    margin: 0 -10px;
  }
  .profiles a {
    display: grid;
    place-items: center;
    width: 48px;
    height: 52px;
    border-radius: 14px;
  }
  .profiles svg {
    width: 34px;
    height: 34px;
    transition: transform 0.2s;
  }

  @media (hover: hover) {
    .go:hover svg {
      transform: translate(3px, -3px);
    }
    .connect:hover svg {
      transform: translate(2px, -2px);
    }
    .profiles a:hover svg {
      transform: translateY(-3px);
    }
    .stones a:hover {
      color: #fff4d6;
    }
  }

  /* Someone on a keyboard can go back to a link under a later card, so the
     cards come apart while one has focus. */
  main:has(a:focus-visible) .card {
    position: relative;
    inset: auto;
  }

  /* a phone on its side: too short to stack */
  @media (max-height: 600px) {
    .card {
      position: relative;
      inset: auto;
    }
  }

  @media (min-width: 900px) {
    .links {
      --pad: clamp(24px, 3vw, 48px);
    }
    main {
      grid-template-columns: 1fr 1.45fr 1fr;
      padding-top: 28px;
    }
    .card {
      position: relative;
      inset: auto;
      height: max(460px, calc(100svh - 148px));
      transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .card:hover {
      transform: translateY(-6px);
    }
    .pyre {
      --base: 0.8;
      --ring: 1.05;
      --seat: 0.9;
      --wide: 0.74;
    }
    .pyre-title {
      font-size: clamp(44px, 4vw, 58px);
    }
    .sixtom-title {
      font-size: clamp(40px, 3.6vw, 52px);
    }
    footer {
      grid-template-columns: 1fr 1.45fr 1fr;
      align-items: center;
      padding: 22px var(--pad) 28px;
    }
    footer p {
      text-wrap: balance;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .links :global(*) {
      transition: none;
    }
  }
</style>

<script lang="ts">
  import { preloadCode } from '$app/navigation';
  import { NAV_ROUTES } from '#lib/nav.js';
  import { gameMode } from '#lib/game-mode.svelte.js';
  import MotionToggle from './MotionToggle.svelte';

  // Bindable so the layout can make the page inert while the menu covers it.
  let { open = $bindable(false) }: { open?: boolean } = $props();
  let hovered = $state(false);
  let locked = $state(false);
  let coin: HTMLButtonElement | undefined = $state();
  // The back-face "+" already renders as an "x" once rotated, so the snake
  // game borrows it: the coin flips to the x glyph and a click quits the
  // game instead of opening the nav menu.
  const inMode = $derived(gameMode.active);

  function handleCoinClick() {
    if (gameMode.active) {
      gameMode.stop();
      return;
    }
    open = !open;
    if (!open) {
      hovered = false;
      locked = true;
    }
  }

  // Escape closes the open menu and hands focus back to the coin (the menu
  // goes inert on close, so focus can't stay on its link).
  function handleKeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape' || !open) return;
    open = false;
    coin?.focus();
  }

  function handleCoinMouseEnter() {
    if (inMode) return;
    if (!locked) hovered = true;
    // Warm all route JS chunks on first coin hover — no-op on subsequent calls.
    for (const r of NAV_ROUTES) {
      void preloadCode(r.href);
    }
  }

  function handleCoinMouseLeave() {
    hovered = false;
    locked = false;
  }

  // Derived coin pose, split so the tilt can lag the flip: `rotate` is the
  // independent property (outer, screen-space — the mirror flips handedness,
  // so outer 7deg == the old inner -7deg, outer -45deg == inner 45deg).
  const coinTransform = $derived((() => {
    if (inMode || open || hovered) return 'rotateY(180deg)';
    return 'rotateY(0deg)';
  })());
  const coinRotate = $derived((() => {
    if (inMode || open) return '-45deg';
    if (hovered) return '13deg';
    return '0deg';
  })());
  const coinTransition = $derived(
    hovered && !(open || inMode)
      ? 'transform 300ms ease-in-out, box-shadow 300ms ease-in-out, rotate 600ms ease-out 300ms'
      : 'transform 300ms ease-in-out, box-shadow 300ms ease-in-out, rotate 150ms ease-in-out',
  );

  const coinBoxShadow = $derived(
    hovered
      ? 'inset 0 0 0 1.5px var(--black), 0 20px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)'
      : 'inset 0 0 0 1.5px var(--black), 0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -2px rgba(0,0,0,0.1)',
  );
</script>

<!-- Coin — fixed top-right -->
<button
  bind:this={coin}
  onclick={handleCoinClick}
  onmouseenter={handleCoinMouseEnter}
  onmouseleave={handleCoinMouseLeave}
  aria-label={inMode ? 'Quit game' : 'Menu'}
  aria-expanded={inMode ? undefined : open}
  aria-controls={inMode ? undefined : 'guide-menu'}
  style="border:0;background:none;padding:0;margin:0;appearance:none;-webkit-appearance:none;box-shadow:none;transform:translateZ(0)"
  class="fixed top-5 right-5 z-[9999] cursor-pointer md:top-6 md:right-8"
>
  <!-- style: directives (not a dynamic style string) so the box-shadow /
       transform values serialize identically on server and client — a
       multi-line interpolated style attribute SSRs verbatim, the browser
       normalizes it, and the two no longer match -> hydration_mismatch. -->
  <div
    class="relative size-10 rounded-full"
    style:background-color="var(--coin)"
    style:box-shadow={coinBoxShadow}
    style:transition={coinTransition}
    style:transform-style="preserve-3d"
    style:transform={coinTransform}
    style:rotate={coinRotate}
  >
    <!-- Front face — hamburger -->
    <span
      style="position:absolute;left:50%;top:50%;width:14px;display:block;transform:translate(-50%,-50%);backface-visibility:hidden"
    >
      <span
        style="display:block;height:2px;width:100%;background-color:var(--black);transform:translateY(-3px)"
      ></span>
      <span
        style="display:block;height:2px;width:100%;background-color:var(--black);transform:translateY(3px)"
      ></span>
    </span>
    <!-- Back face — plus -->
    <span
      style="position:absolute;left:50%;top:50%;width:14px;display:block;transform:translate(-50%,-50%) rotateY(180deg);backface-visibility:hidden"
    >
      <span style="display:block;height:2px;width:100%;background-color:var(--black)"></span>
      <span
        style="position:absolute;top:50%;left:50%;height:14px;width:2px;background-color:var(--black);transform:translate(-50%,-50%)"
      ></span>
    </span>
  </div>
</button>

<svelte:window onkeydown={handleKeydown} />

<!-- Menu overlay. inert while closed: it's only faded out, so without this
     its link stayed in the tab order as an invisible focus stop on every page. -->
<nav
  id="guide-menu"
  inert={!open}
  class="fixed inset-0 z-[9998] flex items-center justify-center backdrop-blur-md transition-all duration-300"
  class:opacity-100={open}
  class:pointer-events-none={!open}
  class:opacity-0={!open}
  style="background-color:var(--coin);transform:translateZ(0)"
>
  <!-- The only thing on a full-screen coin field, so it is sized as a
       statement rather than a link. tracking-pill (0.3em) was tuned for small
       uppercase labels; at display size it opened the word into loose
       lettering, so this steps down to tracking-base. -->
  <a
    href="/"
    onclick={() => (open = false)}
    data-sveltekit-preload-code="hover"
    class="font-display text-[clamp(2.25rem,9vw,5rem)] leading-none tracking-base transition-transform duration-300 hover:scale-110 hover:duration-[4000ms] hover:ease-out"
    style="color:var(--black)"
  >
    go home
  </a>
  <MotionToggle class="absolute bottom-8 font-mono text-sm text-black" />
</nav>

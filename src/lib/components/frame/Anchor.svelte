<script lang="ts">
  import { page } from '$app/state';
  import LazyMount from '#lib/components/LazyMount.svelte';
  import CloudCanvas from '#lib/components/canvas/CloudCanvas.svelte';
  import BrandSignoff from '#lib/components/frame/BrandSignoff.svelte';

  // Pages where the ambient cloud footer competes with the page's own
  // full-bleed animations / immersive scroll. /thoughts and /sounds are
  // full-viewport WIP pages whose own sketch background fills the screen.
  // /links ends on its own footer.
  const HIDE_PREFIXES = ['/anything-but-analog'];
  const EXACT_HIDE = new Set(['/', '/thoughts', '/sounds', '/benny', '/dad', '/links']);

  const pathname = $derived(page.url.pathname);

  const hidden = $derived(
    EXACT_HIDE.has(pathname) ||
      HIDE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`)),
  );
</script>

{#if !hidden}
  <!-- 200px scroll-ahead so the WebGL context warms before the user reaches it -->
  <div class="relative w-full">
    <LazyMount class="relative h-[30dvh] w-full md:h-[50dvh]" rootMargin="200px">
      <CloudCanvas />
    </LazyMount>
    <BrandSignoff tone="light" />
  </div>
{/if}

<script lang="ts">
  // One letter of the wordmark, as dots.
  //
  // Static SVG, not canvas: with nothing animating, vector dots are the
  // sharper choice — the browser antialiases them against the real device
  // pixel grid at any zoom, where a canvas is locked to whatever backing
  // resolution it was sized at.
  //
  // Decorative: BrandSignoff carries the accessible name for the whole mark.
  import { INK_ROWS, INK_TOP, INK_EM, PITCH_EM, FILL, letterDotPath, type WordmarkLetter } from '#lib/wordmark.js';

  let { letter }: { letter: WordmarkLetter } = $props();

  const cols = $derived(letter.rows[0]?.length ?? 0);
  const dots = $derived(letterDotPath(letter));
</script>

<!-- The viewBox is cropped to the inked rows, not the full padded grid, so the
     box height IS the letterform height and nothing hangs below the baseline.
     The trailing margin restores the wordmark's own letter-spacing, which
     cropping each glyph to its ink box would otherwise throw away. -->
<svg
  class="glyph"
  style:height="{INK_EM}em"
  style:margin-right="{letter.gap * PITCH_EM}em"
  viewBox="0 {INK_TOP} {cols} {INK_ROWS}"
  fill="none"
  aria-hidden="true"
  focusable="false"
>
  <!-- One path per glyph keeps every dot without hydrating 1,543 circles. -->
  <path d={dots} stroke="currentColor" stroke-width={FILL} stroke-linecap="round" />
</svg>

<style>
  .glyph {
    /* An inline-block's baseline is its bottom margin edge, so with the box
       cropped to the ink the glyph sits directly on the baseline. */
    display: inline-block;
    vertical-align: baseline;
    width: auto;
  }
</style>

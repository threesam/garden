<script lang="ts">
  // Stops everything on the site that moves by itself (WCAG 2.2.2). Hidden when
  // the computer already asks for less motion: nothing is moving then.
  import { motion } from '#lib/motion.svelte.js';

  let { class: klass = '' }: { class?: string } = $props();
</script>

<button
  type="button"
  onclick={motion.toggle}
  class="min-h-6 cursor-pointer underline underline-offset-4 hover:no-underline motion-reduce:hidden {klass}"
>
  {motion.paused ? 'play motion' : 'pause motion'}
</button>

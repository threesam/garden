import type { Attachment } from 'svelte/attachments';
import { cancelIdle, scheduleIdle } from '#lib/perf/idle.js';

/** Phones stack the cards, and a covered card still counts as on screen. */
function isCovered(card: Element | null): boolean {
  const next = card?.nextElementSibling;
  if (!card || !next) return false;
  const a = card.getBoundingClientRect();
  const b = next.getBoundingClientRect();
  return a.left === b.left && b.top - a.top < 40;
}

/** Reduced motion is on: draw one frame and hold it. */
export const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The page clock, for a frame drawn outside the loop. Under reduced motion it
 * stands at 0, so a resize redraws the same picture. */
export const clock = () => (isStill() ? 0 : performance.now());

/**
 * Calls `draw` with the page clock at up to `fps`, only while `el` can be seen.
 * Waits under reduced motion: draw one frame yourself for that. Returns the
 * cleanup.
 */
export function whileVisible(el: Element, draw: (ms: number) => void, fps: number): () => void {
  const card = el.closest('article');
  let raf = 0;
  let last = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    // 2ms of slack, or a 60fps cap on a 60Hz screen drops every other frame
    if (now - last < 1000 / fps - 2 || isStill() || isCovered(card)) return;
    last = now;
    draw(now);
  };
  const observer = new IntersectionObserver((entries) => {
    cancelAnimationFrame(raf);
    if (entries.at(-1)?.isIntersecting) raf = requestAnimationFrame(tick);
  });
  observer.observe(el);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(raf);
  };
}

/** Starts a sketch once the page is up. Opening WebGL can hold the page for
 * 100ms or more, so the links and the stills under the sketch come first. */
export function whenIdle<T extends EventTarget>(sketch: Attachment<T>): Attachment<T> {
  return (el) => {
    let stop: ReturnType<typeof sketch>;
    const handle = scheduleIdle(() => {
      stop = sketch(el);
    });
    return () => {
      cancelIdle(handle);
      stop?.();
    };
  };
}

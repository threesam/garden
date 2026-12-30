// The "pause motion" switch, for people who want the site to hold still without
// changing their whole computer's setting. Remembered between visits.
import { untrack } from 'svelte';
import { browser } from '$app/env';

const KEY = 'motion-paused';

class Motion {
  paused = $state(false);

  constructor() {
    if (!browser) return;
    try {
      this.paused = localStorage.getItem(KEY) === '1';
    } catch {
      // storage blocked: the switch still works, it just isn't remembered
    }
  }

  toggle = () => {
    this.paused = !this.paused;
    try {
      if (this.paused) localStorage.setItem(KEY, '1');
      else localStorage.removeItem(KEY);
    } catch {
      // as above
    }
  };
}

export const motion = new Motion();

/** The computer asks for less motion. Loops can stop for good. */
export const prefersStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Hold the picture, for either reason. The switch can be flipped back at any
 * time, so ask on every frame and keep the loop alive while it is only paused.
 * Untracked: an attachment that asks must not be torn down when it changes. */
export const isStill = () => untrack(() => motion.paused) || prefersStill();

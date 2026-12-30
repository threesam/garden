// The voronoi portrait from /self. That one moves only when it is touched; here
// a slow wandering touch keeps it going until a real mouse arrives. The canvas
// sits over a still of the same picture and fades in once it has drawn, so with
// no WebGL, no scripts or reduced motion the still is what you see.
import type { Attachment } from 'svelte/attachments';
import { parseHex } from '#lib/canvas/color.js';
import { prefersStill } from '#lib/motion.svelte.js';
import { createVoronoi } from './voronoi-renderer';
import { whileVisible } from './while-visible';

export function voronoiDrift(src: string): Attachment<HTMLCanvasElement> {
  return (canvas) => {
    if (prefersStill()) return;
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
    if (!gl) return;

    const style = getComputedStyle(canvas);
    const make = () =>
      createVoronoi(gl, {
        invert: true,
        showLetters: false,
        fit: 'cover',
        whiteColor: parseHex(style.getPropertyValue('--white').trim()),
        blackColor: parseHex(style.getPropertyValue('--black').trim()),
      });

    let renderer: ReturnType<typeof make> = null;
    let hand: { x: number; y: number } | null = null;
    let influence = 0;
    const at = { x: 0.5, y: 0.6 };

    const draw = (ms: number) => {
      const s = ms * 0.00035;
      const to = hand ?? { x: 0.5 + 0.34 * Math.sin(s * 1.3), y: 0.62 + 0.26 * Math.sin(s * 2.1 + 1) };
      at.x += (to.x - at.x) * 0.08;
      at.y += (to.y - at.y) * 0.08;
      influence += ((hand ? 1 : 0.8) - influence) * 0.05;
      const dpr = Math.min(devicePixelRatio, 2);
      renderer?.draw({
        width: Math.round(canvas.clientWidth * dpr),
        height: Math.round(canvas.clientHeight * dpr),
        scale: 30,
        influence,
        x: at.x,
        y: at.y,
      });
    };

    const img = new Image();
    const start = () => {
      if (!img.complete) return;
      renderer = make();
      if (!renderer) return;
      renderer.upload(img);
      draw(performance.now());
      canvas.style.opacity = '1';
    };
    img.onload = start;
    img.src = src;

    const card = canvas.closest('article');
    const listeners = new AbortController();
    const { signal } = listeners;
    card?.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType !== 'mouse') return;
        const box = canvas.getBoundingClientRect();
        hand = { x: (e.clientX - box.left) / box.width, y: 1 - (e.clientY - box.top) / box.height };
      },
      { signal },
    );
    card?.addEventListener('pointerleave', () => (hand = null), { signal });
    // A phone can take the graphics context away. Go back to the still, and
    // rebuild if it returns.
    canvas.addEventListener(
      'webglcontextlost',
      (e) => {
        e.preventDefault();
        renderer = null;
        canvas.style.opacity = '0';
      },
      { signal },
    );
    canvas.addEventListener('webglcontextrestored', start, { signal });

    const stop = whileVisible(canvas, draw, 30);
    return () => {
      stop();
      listeners.abort();
      img.onload = null;
      renderer?.dispose();
    };
  };
}

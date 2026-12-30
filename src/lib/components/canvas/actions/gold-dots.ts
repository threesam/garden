// SIXTOM's gold dots, from sixtom.com: a grid whose circles swell and brighten
// where a slow drifting noise field runs high.
import type { Attachment } from 'svelte/attachments';
import { makeNoise } from '#lib/art/noise.js';
import { clock, whileVisible } from './while-visible';

const BLOBS = 4.5; // noise blobs across the short side of the screen
const DRIFT = 0.00024; // noise units per ms
const HEAD_START = 3400; // ms: opens on a good moment, which reduced motion keeps

const noise = makeNoise(20);
const mix = (n: number, from: number, to: number) => from + n * (to - from);

export const goldDots: Attachment<HTMLCanvasElement> = (canvas) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let space = 1;
  let blobScale = 1;
  let points: { x: number; y: number }[] = [];

  const draw = (ms: number) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const drift = (ms + HEAD_START) * DRIFT;
    for (const { x, y } of points) {
      const n = noise(x * blobScale + drift, y * blobScale + drift * 0.4);
      ctx.fillStyle = `oklch(${mix(n, 72, 80).toFixed(1)}% 0.16 ${mix(n, 66, 86).toFixed(1)} / ${mix(n, 0.1, 0.85).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, space * mix(n, 0.12, 0.95), 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const resize = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = canvas;
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const short = Math.min(innerWidth, innerHeight);
    space = short / (innerWidth < 768 ? 32 : 46);
    blobScale = BLOBS / short;
    // The grid runs past every edge, so the card crops it and no border shows.
    const lines = (size: number) => {
      const count = Math.ceil(size / space) + 3;
      return Array.from({ length: count }, (_, i) => size / 2 + (i - (count - 1) / 2) * space);
    };
    points = lines(width).flatMap((x) =>
      lines(height).map((y) => ({
        x: x + (noise(x * 0.1, y * 0.1) - 0.5) * space * 0.5,
        y: y + (noise(y * 0.1, x * 0.1) - 0.5) * space * 0.5,
      })),
    );
    draw(clock());
  });
  resize.observe(canvas);
  const stop = whileVisible(canvas, draw, 20);
  return () => {
    resize.disconnect();
    stop();
  };
};

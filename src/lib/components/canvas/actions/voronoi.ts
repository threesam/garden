import type { Action } from 'svelte/action';
import { createVoronoi } from './voronoi-renderer';
import type { GalleryCommand, VoronoiFrame } from './voronoi-renderer';
import { parseHex } from '#lib/canvas/color.js';

const SCALE_DESKTOP = 60.0;
const SCALE_MOBILE = 40.0;
const MOBILE_BREAK = 640;

export interface VoronoiParams {
  gallery?: boolean | undefined;
  invert?: boolean | undefined;
  showLetters?: boolean | undefined;
  imageSrc?: string | undefined;
  mobileImageSrc?: string | undefined;
  scale?: number | undefined;
  fit?: 'contain' | 'cover' | undefined;
  renderScale?: number | undefined;
  /** Fires once the canvas has painted its first real frame — after the
   *  image-backed texture is uploaded if imageSrc is set, or immediately
   *  on the gradient-only path otherwise. Callers can flip an opacity
   *  transition here to avoid the gradient-then-image flash. */
  onReady?: (() => void) | undefined;
}

export const voronoi: Action<HTMLCanvasElement, VoronoiParams> = (node, initialParams) => {
  const params: VoronoiParams = initialParams;
  const {
    invert = false,
    showLetters = true,
    imageSrc,
    mobileImageSrc,
    scale,
    fit = 'contain',
    renderScale = 1,
    onReady,
  } = params;

  const activeImageSrc =
    mobileImageSrc && window.innerWidth < MOBILE_BREAK ? mobileImageSrc : imageSrc;

  let raf = 0;
  let visible = true;
  let hovering = false;
  let dragging = false;
  let influence = 0;
  // Image-backed instances skip rendering until the texture is uploaded —
  // otherwise the shader's gradient cells flash on screen for a frame or
  // two before the image-sampling path takes over. Gradient-only instances
  // (no imageSrc) flip this true at init so they paint immediately.
  let imageReady = !activeImageSrc;
  let readyFired = false;
  const mouseUv = { x: -10, y: -10 };
  const smoothMouse = { x: -10, y: -10 };

  const style = getComputedStyle(node);
  const whiteColor = parseHex(style.getPropertyValue('--white').trim() || '#f5f4f0');
  const blackColor = parseHex(style.getPropertyValue('--black').trim() || '#1a1a14');

  const colors = { invert, showLetters, fit, whiteColor, blackColor };
  let needsRender = true;
  let alive = true;
  let worker: Worker | undefined;
  let renderer: ReturnType<typeof createVoronoi> = null;
  let frameWidth = 1;
  let frameHeight = 1;
  let resolvedScale = SCALE_DESKTOP;

  function ready() {
    if (!alive || readyFired) return;
    readyFired = true;
    onReady?.();
  }

  function startOnPage() {
    worker?.terminate();
    worker = undefined;
    if (!alive || readyFired) return;
    const gl = node.getContext('webgl', { antialias: false, alpha: false });
    if (!gl) return;
    renderer = createVoronoi(gl, colors);
    if (!renderer || !activeImageSrc) return;
    imageReady = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!alive || !renderer) return;
      renderer.upload(img);
      imageReady = true;
      needsRender = true;
    };
    img.src = activeImageSrc;
  }

  // Keep the element untouched until we have the first frame. If the browser
  // lacks worker WebGL or cannot decode the image, the original renderer can
  // still claim the canvas. Only the gallery opts in to the worker.
  if (
    params.gallery &&
    activeImageSrc &&
    typeof Worker !== 'undefined' &&
    typeof OffscreenCanvas !== 'undefined'
  ) {
    try {
      worker = new Worker(new URL('./voronoi.worker.ts', import.meta.url), { type: 'module' });
      worker.onerror = startOnPage;
      worker.onmessage = ({ data }: MessageEvent<'ready' | 'fallback' | ImageBitmap>) => {
        if (data === 'fallback') {
          startOnPage();
        } else if (data === 'ready') {
          imageReady = true;
          needsRender = true;
        } else {
          if (!alive || !worker || data.width !== frameWidth || data.height !== frameHeight) {
            data.close();
            return;
          }
          if (node.width !== data.width) node.width = data.width;
          if (node.height !== data.height) node.height = data.height;
          const ctx = node.getContext('bitmaprenderer');
          if (ctx) {
            ctx.transferFromImageBitmap(data);
          } else {
            node.getContext('2d')?.drawImage(data, 0, 0);
            data.close();
          }
          ready();
        }
      };
      worker.postMessage({
        type: 'init',
        style: colors,
        src: new URL(activeImageSrc, document.baseURI).href,
      } satisfies GalleryCommand);
    } catch {
      startOnPage();
    }
  } else {
    startOnPage();
  }

  function updateMouseUv(e: MouseEvent | Touch) {
    const rect = node.getBoundingClientRect();
    mouseUv.x = (e.clientX - rect.left) / rect.width;
    mouseUv.y = 1.0 - (e.clientY - rect.top) / rect.height;
  }

  const onMouseEnter = () => {
    hovering = true;
  };
  const onMouseLeave = () => {
    hovering = false;
    dragging = false;
  };
  const onMouseMove = (e: MouseEvent) => {
    updateMouseUv(e);
  };
  const onMouseDown = () => {
    dragging = true;
  };
  const onMouseUp = () => {
    dragging = false;
  };
  const onTouchStart = (e: TouchEvent) => {
    hovering = true;
    dragging = true;
    if (e.touches[0]) updateMouseUv(e.touches[0]);
  };
  const onTouchMove = (e: TouchEvent) => {
    if (e.touches[0]) updateMouseUv(e.touches[0]);
  };
  const onTouchEnd = () => {
    hovering = false;
    dragging = false;
  };

  node.addEventListener('mouseenter', onMouseEnter);
  node.addEventListener('mouseleave', onMouseLeave);
  node.addEventListener('mousemove', onMouseMove);
  node.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  node.addEventListener('touchstart', onTouchStart, { passive: true });
  node.addEventListener('touchmove', onTouchMove, { passive: true });
  node.addEventListener('touchend', onTouchEnd);

  function resize() {
    // Render at the device's physical pixel density (capped at 2× for perf)
    // so the cell edges stay crisp on retina screens — without this the
    // buffer is CSS-pixel sized and the browser upscales it, blurring the
    // lines on a 2–3× phone.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    frameWidth = Math.max(1, Math.round(node.offsetWidth * renderScale * dpr));
    frameHeight = Math.max(1, Math.round(node.offsetHeight * renderScale * dpr));
    resolvedScale = scale ?? (node.offsetWidth < MOBILE_BREAK ? SCALE_MOBILE : SCALE_DESKTOP);
    needsRender = true;
  }

  resize();

  const observer = new IntersectionObserver(
    ([entry]) => {
      const wasVisible = visible;
      visible = entry?.isIntersecting ?? true;
      if (visible && !wasVisible && !raf) {
        raf = requestAnimationFrame(render);
      }
    },
    { threshold: 0 },
  );
  observer.observe(node);

  // Re-fit on width changes (rotation, real layout shifts) and on aspect
  // changes. The aspect trigger is what catches the one-time banner reshape
  // when the source image loads and the container swaps the placeholder aspect
  // for the image's real one — without it the canvas keeps the wrong-aspect
  // buffer and object-cover scales it up, blurring + cropping the result.
  //
  // Height-only changes at a CONSTANT aspect are still ignored: iOS Safari
  // grows the viewport as the URL bar collapses on scroll, scaling dvh-sized
  // banners proportionally (aspect unchanged) — re-fitting there would
  // reshuffle every cell under the user.
  let lastWidth = node.offsetWidth;
  let lastAspect = node.offsetWidth / Math.max(1, node.offsetHeight);
  let resizeTimer = 0;
  const resizeObserver = new ResizeObserver(() => {
    const width = node.offsetWidth;
    const aspect = width / Math.max(1, node.offsetHeight);
    const aspectChanged = Math.abs(aspect - lastAspect) > lastAspect * 0.01;
    if (width === lastWidth && !aspectChanged) return;
    lastWidth = width;
    lastAspect = aspect;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 100) as unknown as number;
  });
  resizeObserver.observe(node);

  function render() {
    raf = 0;
    if (!visible) return;
    raf = requestAnimationFrame(render);

    // Snappy easings so the image-reveal tracks the cursor near-instantly; a
    // touch of smoothing still avoids per-pixel jitter. The previous 0.08/0.1
    // rates trailed the cursor ~0.5s and read as lag.
    const targetInfluence = hovering || dragging ? 1.0 : 0.0;
    const prevInfluence = influence;
    influence += (targetInfluence - influence) * 0.3;
    if (Math.abs(influence) < 0.001) influence = 0;

    const prevMx = smoothMouse.x;
    const prevMy = smoothMouse.y;
    smoothMouse.x += (mouseUv.x - smoothMouse.x) * 0.5;
    smoothMouse.y += (mouseUv.y - smoothMouse.y) * 0.5;

    const changed =
      Math.abs(influence - prevInfluence) > 0.0005 ||
      Math.abs(smoothMouse.x - prevMx) > 0.0005 ||
      Math.abs(smoothMouse.y - prevMy) > 0.0005;

    if (!imageReady) return;

    if (changed || needsRender) {
      needsRender = false;
      const frame: VoronoiFrame = {
        width: frameWidth,
        height: frameHeight,
        scale: resolvedScale,
        influence,
        x: smoothMouse.x,
        y: smoothMouse.y,
      };
      if (worker) {
        worker.postMessage({ type: 'draw', frame } satisfies GalleryCommand);
      } else if (renderer) {
        renderer.draw(frame);
        ready();
      }
    }
  }

  raf = requestAnimationFrame(render);

  return {
    destroy() {
      alive = false;
      clearTimeout(resizeTimer);
      observer.disconnect();
      resizeObserver.disconnect();
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('mouseup', onMouseUp);
      node.removeEventListener('mouseenter', onMouseEnter);
      node.removeEventListener('mouseleave', onMouseLeave);
      node.removeEventListener('mousemove', onMouseMove);
      node.removeEventListener('mousedown', onMouseDown);
      node.removeEventListener('touchstart', onTouchStart);
      node.removeEventListener('touchmove', onTouchMove);
      node.removeEventListener('touchend', onTouchEnd);
      worker?.terminate();
      renderer?.dispose();
    },
  };
};

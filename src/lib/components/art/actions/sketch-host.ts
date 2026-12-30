import type { Action } from 'svelte/action';
import type { Sketch } from '#lib/art/types.js';
import { loadSketch } from '#lib/art/load-sketch.js';
import { mulberry32 } from '#lib/art/rng.js';
import { makeNoise } from '#lib/art/noise.js';
import { motion, prefersStill } from '#lib/motion.svelte.js';

export interface SketchHostParams {
	slug: string;
	seed?: number | undefined;
	/**
	 * When true the sketch ticks. When false it stops ticking (frees the CPU)
	 * but keeps the last frame painted so it can be faded out.
	 */
	active: boolean;
	/**
	 * When false, the canvas does not receive pointer events, preventing any
	 * mouse/touch reactivity in the sketch. Defaults to true.
	 */
	interactive?: boolean;
}

/**
 * Svelte action that owns the full sketch lifecycle on a canvas element.
 * The parent must be a positioned container whose dimensions the canvas
 * should fill.
 *
 * Usage:
 *   <canvas use:sketchHost={{ slug, active }}></canvas>
 */
export const sketchHost: Action<HTMLCanvasElement, SketchHostParams> = (
	canvas,
	initialParams,
) => {
	let params = { ...initialParams };

	// Resolved asynchronously once the sketch's chunk loads (see `load` below).
	let sketch: Sketch | null = null;
	let destroyed = false;

	const actualSeed = params.seed ?? Math.floor(Math.random() * 1_000_000);
	const rng = mulberry32(actualSeed);
	const noise = makeNoise(actualSeed);

	let rafId = 0;
	let resizeTimeout: ReturnType<typeof setTimeout>;
	let cleanup: (() => void) | null = null;
	let tick: ((api: import('#lib/art/types.js').SketchAPI, frame: number) => void) | null = null;
	let frame = 0;
	let api: import('#lib/art/types.js').SketchAPI | null = null;
	let hasSetup = false;
	// Tracked separately so teardown/setup after an active change can read
	// the most recent value without closing over the initial props object.
	let activeRef = params.active;

	const container = canvas.parentElement!;

	function applyInteractive() {
		canvas.style.pointerEvents = params.interactive === false ? 'none' : '';
	}

	function setupSketch() {
		if (!sketch) return;
		const dpr = sketch.lowDpr ? 1 : (window.devicePixelRatio || 1);
		const w = container.offsetWidth;
		const h = container.offsetHeight;
		if (w === 0 || h === 0) return;

		if (!sketch.manualCanvas) {
			canvas.width = w * dpr;
			canvas.height = h * dpr;
			canvas.style.width = `${w}px`;
			canvas.style.height = `${h}px`;
			const ctx = canvas.getContext('2d')!;
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			api = {
				ctx,
				w,
				h,
				dpr,
				rng,
				noise,
				lerp: (a, b, t) => a + (b - a) * t,
				map: (v, a1, a2, b1, b2) => b1 + ((v - a1) / (a2 - a1)) * (b2 - b1),
				dist: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1),
			};
		} else {
			api = {
				// eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment
				ctx: null as any,
				w,
				h,
				dpr,
				rng,
				noise,
				lerp: (a, b, t) => a + (b - a) * t,
				map: (v, a1, a2, b1, b2) => b1 + ((v - a1) / (a2 - a1)) * (b2 - b1),
				dist: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1),
			};
		}

		const result = sketch.setup(api, canvas);
		if (result) {
			tick = result.tick ?? null;
			cleanup = result.cleanup ?? null;
		}
		frame = 0;
		hasSetup = true;
	}

	function teardownSketch() {
		if (rafId) {
			cancelAnimationFrame(rafId);
			rafId = 0;
		}
		if (cleanup) cleanup();
		cleanup = null;
		tick = null;
		api = null;
		// Stop ticking (frees the CPU — the expensive part) but keep the last
		// frame painted so an overlay can fade it out smoothly instead of it
		// blanking instantly. The buffer is reset by the next setup().
		hasSetup = false;
	}

	function tickFrame() {
		rafId = 0;
		if (!activeRef || !api || !tick) return;
		// Paused still draws the first frame, so a new piece isn't blank.
		if (!motion.paused || frame === 0) tick(api, frame++);
		// A backdrop holds its first frame under reduced motion. A piece someone
		// opened to play with (interactive) is theirs to move.
		if (params.interactive === false && prefersStill()) return;
		rafId = requestAnimationFrame(tickFrame);
	}

	function startTick() {
		if (rafId || !tick) return;
		rafId = requestAnimationFrame(tickFrame);
	}

	function stateSync() {
		if (activeRef) {
			if (!hasSetup) setupSketch();
			startTick();
		} else if (hasSetup) {
			teardownSketch();
		}
	}

	// Fetch the sketch's chunk on demand, then sync. The token guards against a
	// slug change landing while a previous load is still in flight (stale result
	// is dropped), and `destroyed` guards against resolving after teardown.
	let loadToken = 0;
	function load(slug: string) {
		const token = ++loadToken;
		void loadSketch(slug).then((s) => {
			if (destroyed || token !== loadToken) return;
			sketch = s;
			stateSync();
		});
	}

	applyInteractive();
	load(params.slug);

	const ro = new ResizeObserver(() => {
		clearTimeout(resizeTimeout);
		resizeTimeout = setTimeout(() => {
			if (!hasSetup) return;
			teardownSketch();
			setupSketch();
			if (activeRef) startTick();
		}, 150);
	});
	ro.observe(container);

	return {
		update(newParams: SketchHostParams) {
			const wasActive = activeRef;
			activeRef = newParams.active;
			// If only active/interactive changed, sync without full teardown.
			if (newParams.slug === params.slug && newParams.seed === params.seed) {
				if (wasActive !== newParams.active) stateSync();
				params = { ...newParams };
				applyInteractive();
				return;
			}
			// slug/seed changed — full re-init against a freshly loaded chunk.
			params = { ...newParams };
			if (hasSetup) teardownSketch();
			sketch = null;
			applyInteractive();
			load(newParams.slug);
		},
		destroy() {
			destroyed = true;
			clearTimeout(resizeTimeout);
			ro.disconnect();
			if (hasSetup) teardownSketch();
		},
	};
};

<script lang="ts">
	import { onMount } from 'svelte';
	import type { Component } from 'svelte';
	import { isStill, motion } from '#lib/motion.svelte.js';
	import DanaLabel from '#lib/components/messages/DanaLabel.svelte';

	type ItemHandle =
		| 'self'
		| 'deana'
		| 'shelf'
		| 'anything-but-analog'
		| 'thoughts'
		| 'sounds';

	const UNIQUE_ITEMS: { label: string; handle: ItemHandle; href: string }[] = [
		{ label: 'self', handle: 'self', href: '/self' },
		{ label: 'sounds', handle: 'sounds', href: '/sounds' },
		{ label: 'thoughts', handle: 'thoughts', href: '/thoughts' },
		{ label: 'D-ANA', handle: 'deana', href: '/deana' },
		{ label: 'shelf', handle: 'shelf', href: '/shelf' },
		{ label: 'analog', handle: 'anything-but-analog', href: '/anything-but-analog' },
	];

	const UNIQUE_COUNT = UNIQUE_ITEMS.length;
	const LOOPED = [...UNIQUE_ITEMS, ...UNIQUE_ITEMS].map((it, i) => ({ id: i, ...it }));

	const CARD_GAP = 24;
	const SPEED = 30;
	const LOOKAHEAD = 1;

	function paletteFor(i: number): 'cream' | 'dark' {
		return (i % UNIQUE_COUNT) % 2 === 0 ? 'cream' : 'dark';
	}

	let stripEl: HTMLDivElement | undefined = $state();
	// `activeRange` tracks the current viewport buffer (can shrink in both
	// directions as the user scrolls). `mountedHi` is the monotonic high-
	// water mark — once a card has ever entered the buffer it stays mounted.
	//
	// Why sticky mount? WebGL shader compile is the dominant cost of mounting
	// a hero canvas (~80 ms long task, observed). Paying it once per card on
	// first scroll-pass and never again is much smoother than churning mounts
	// on every loop of the strip. Off-screen ticking is suppressed inside
	// each canvas (IO in metaball/voronoi/particle-text/EyeOcean; sketch-host
	// pauses when its `active` prop drops to false — we pass `inView(i)`
	// there so it stops between in-viewport visits).
	let activeRange = $state<[number, number]>([0, 0]);
	let mountedHi = $state(-1);
	let canvasesArmed = $state(false);

	// `isActive`: has this card ever been in the buffer? Governs mount.
	function isActive(i: number): boolean {
		return canvasesArmed && i <= mountedHi;
	}

	// `inView`: is this card currently in the viewport buffer? Used as the
	// `active` prop for sketch-host so off-screen sketches stop ticking.
	function inView(i: number): boolean {
		return i >= activeRange[0] && i <= activeRange[1];
	}

	// Canvas modules loaded on demand, cached by handle.
	// Heterogeneous canvas components — any is the honest cache value type.
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	type AnyComponent = Component<any>;
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- import cache; never read by the template
	const moduleCache = new Map<string, Promise<AnyComponent>>();

	function getCanvasModule(handle: string): Promise<AnyComponent> {
		if (moduleCache.has(handle)) return moduleCache.get(handle)!;
		let p: Promise<AnyComponent>;
		if (handle === 'self') {
			p = import('#lib/components/canvas/VoronoiCanvas.svelte').then((m) => m.default);
		} else if (handle === 'deana') {
			p = import('#lib/components/messages/EmojiCardBg.svelte').then((m) => m.default);
		} else if (handle === 'shelf') {
			p = import('#lib/components/canvas/MetaballCanvas.svelte').then((m) => m.default);
		} else if (handle === 'anything-but-analog') {
			p = import('#lib/components/canvas/ParticleTextCanvas.svelte').then((m) => m.default);
		} else if (handle === 'thoughts') {
			p = import('#lib/components/art/SketchHost.svelte').then((m) => m.default);
		} else if (handle === 'sounds') {
			p = import('#lib/sounds/EyeOcean.svelte').then((m) => m.default);
		} else {
			p = Promise.resolve(undefined as unknown as AnyComponent);
		}
		moduleCache.set(handle, p);
		return p;
	}

	// Set once the strip is running, so the pause switch can stop or restart it.
	let recruise: (() => void) | undefined;
	$effect(() => {
		void motion.paused;
		recruise?.();
	});

	onMount(() => {
		if (!stripEl) return;
		const section = stripEl.parentElement!;

		let offsetRef = 0;
		// Reduced or paused motion: the strip only moves when it's dragged or scrolled.
		const cruise = () => (isStill() ? 0 : SPEED);
		let speedRef = cruise();
		let targetSpeedRef = cruise();
		let rafRef = 0;
		let lastRef = performance.now();
		let activeRangeRef: [number, number] = [0, 0];
		let stripW = 1;
		let measured = false;

		const drag = {
			active: false,
			startX: 0,
			startOffset: 0,
			lastX: 0,
			lastTime: 0,
			velocity: 0,
		};

		function measure() {
			const firstCard = stripEl!.firstElementChild as HTMLElement | null;
			if (firstCard && firstCard.offsetWidth > 0) {
				stripW = UNIQUE_COUNT * (firstCard.offsetWidth + CARD_GAP);
				measured = true;
			}
		}

		function wake() {
			if (!rafRef) {
				lastRef = performance.now();
				rafRef = requestAnimationFrame(tick);
			}
		}

		function tick(now: number) {
			const dt = Math.min((now - lastRef) / 1000, 0.1);
			lastRef = now;
			if (stripW < 2) measure();

			// Stopping is a response to intent (the pointer arrived), so it settles
			// decisively; starting again is ambient, so it eases back slowly. At the
			// old 0.1 the strip took ~55 frames (~900ms) to actually come to rest,
			// which is a long time to wait with the cursor already on a card you
			// mean to click. 0.25 lands it in ~330ms and still glides.
			const lerpRate = targetSpeedRef === 0 ? 0.25 : 0.02;
			speedRef += (targetSpeedRef - speedRef) * lerpRate;
			if (Math.abs(speedRef) < 0.1) speedRef = 0;

			if (!drag.active) {
				if (Math.abs(drag.velocity) > 0.5) {
					offsetRef += drag.velocity * dt;
					drag.velocity *= 0.95;
				} else {
					drag.velocity = 0;
					offsetRef += speedRef * dt;
				}
			}

			offsetRef = ((offsetRef % stripW) + stripW) % stripW;
			stripEl!.style.transform = `translate3d(${-offsetRef}px,0,0)`;

			let mounting = false;
			const stride = stripW / UNIQUE_COUNT;
			if (measured && stride > 0) {
				const sectionW = section.clientWidth;
				const first = Math.floor(offsetRef / stride) - LOOKAHEAD;
				const last = Math.ceil((offsetRef + sectionW) / stride) + LOOKAHEAD - 1;
				const lo = Math.max(0, first);
				let hi = Math.min(LOOPED.length - 1, last);
				const cur = activeRangeRef;
				// Slow-expand hi by 1 per frame so a fast scroll doesn't
				// stack many mounts in the same frame — keeps the warm-up
				// jank distributed.
				if (hi > cur[1] + 1) {
					hi = cur[1] + 1;
					mounting = true; // don't rest until every visible card is in
				}
				if (cur[0] !== lo || cur[1] !== hi) {
					activeRangeRef = [lo, hi];
					activeRange = [lo, hi];
				}
				// Sticky high-water mark: once a card has been in the buffer,
				// keep it mounted. The canvases inside pause themselves when
				// scrolled off, so mounted-but-offscreen is near-free.
				if (hi > mountedHi) mountedHi = hi;
			}

			const isIdle =
				!mounting &&
				targetSpeedRef === 0 &&
				speedRef === 0 &&
				Math.abs(drag.velocity) < 0.5 &&
				!drag.active;
			if (isIdle) {
				rafRef = 0;
				return;
			}
			rafRef = requestAnimationFrame(tick);
		}

		rafRef = requestAnimationFrame(tick);

		// Arm canvases at first idle so their setup never competes with
		// hydration or the LCP paint. timeout guarantees they still appear on
		// busy main threads; rAF fallback covers browsers without rIC.
		const useIdle = typeof requestIdleCallback === 'function';
		function arm() {
			canvasesArmed = true;
		}
		const armHandle = useIdle
			? requestIdleCallback(arm, { timeout: 2000 })
			: requestAnimationFrame(() => requestAnimationFrame(arm));

		const ro = new ResizeObserver(() => {
			measure();
			wake();
		});
		ro.observe(section);

		function onEnter() {
			targetSpeedRef = 0;
		}
		function onLeave() {
			targetSpeedRef = cruise();
			wake();
		}
		recruise = onLeave;

		function onDown(e: PointerEvent) {
			didDrag = false;
			drag.active = true;
			drag.startX = e.clientX;
			drag.startOffset = offsetRef;
			drag.lastX = e.clientX;
			drag.lastTime = performance.now();
			drag.velocity = 0;
			wake();
		}

		function onMove(e: PointerEvent) {
			if (!drag.active) return;
			if (Math.abs(e.clientX - drag.startX) > 5) didDrag = true;
			offsetRef = drag.startOffset - (e.clientX - drag.startX);
			const now = performance.now();
			const vDt = (now - drag.lastTime) / 1000;
			if (vDt > 0) drag.velocity = -(e.clientX - drag.lastX) / vDt;
			drag.lastX = e.clientX;
			drag.lastTime = now;
		}

		function onUp() {
			drag.active = false;
		}

		function onWheel(e: WheelEvent) {
			if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
				e.preventDefault();
				drag.velocity = 0;
				offsetRef += e.deltaX;
				wake();
			}
		}

		section.addEventListener('mouseenter', onEnter);
		section.addEventListener('mouseleave', onLeave);
		section.addEventListener('pointerdown', onDown);
		window.addEventListener('pointermove', onMove);
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onUp);
		section.addEventListener('wheel', onWheel, { passive: false });

		return () => {
			cancelAnimationFrame(rafRef);
			if (useIdle) cancelIdleCallback(armHandle);
			else cancelAnimationFrame(armHandle);
			ro.disconnect();
			section.removeEventListener('mouseenter', onEnter);
			section.removeEventListener('mouseleave', onLeave);
			section.removeEventListener('pointerdown', onDown);
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onUp);
			section.removeEventListener('wheel', onWheel);
		};
	});

	let didDrag = false;

	function handleClick(e: MouseEvent, item: { href: string; handle: string }) {
		if (didDrag) {
			e.preventDefault();
			return;
		}
		e.preventDefault();
		window.umami?.track('gallery-card-click', { handle: item.handle });
		window.location.href = item.href;
	}
</script>

<section
	class="h-full w-full cursor-grab overflow-hidden active:cursor-grabbing"
	style="touch-action: none; padding: {CARD_GAP}px;"
	data-gallery-strip
>
	<div
		bind:this={stripEl}
		class="flex h-full"
		style="gap: {CARD_GAP}px; will-change: transform;"
	>
		{#each LOOPED as item, i (`${item.id}-${i}`)}
			{@const visible = isActive(i)}
			{@const cream = paletteFor(i) === 'cream'}
			<!-- The second half is the loop's visual copy: keep it clickable but out
			     of the tab order and a11y tree, or every card is announced twice. -->
			{@const copy = i >= UNIQUE_COUNT}
			<a
				href={item.href}
				aria-hidden={copy || undefined}
				tabindex={copy ? -1 : undefined}
				draggable="false"
				data-sveltekit-preload-data="false"
				onclick={(e) => { handleClick(e, item); }}
				class="gallery-card group relative flex h-full shrink-0 flex-col overflow-hidden rounded-2xl shadow-sm transition-[transform,box-shadow] duration-700 hover:shadow-none hover:[transform:rotate(-1.3deg)]"
				style="aspect-ratio: 20 / 29;"
			>
				<!-- Image area: locked to 4:5 so canvases that bake at that aspect
				     render without stretch. The card aspect (20:29) is 4:5 + ~14%
				     fixed-height label. Static shell bg is the OPPOSITE of the
				     label palette (cream label → black shell, dark label → cream
				     shell) so a card scrolling into view has a high-contrast
				     placeholder while its canvas mounts and paints, then the
				     canvas fades in on top instead of popping. -->
				<div
					class="relative w-full overflow-hidden {cream ? 'bg-black' : 'bg-white'}"
					style="aspect-ratio: 4 / 5;"
				>
					{#if visible}
						<!-- Canvas container fades in after a short delay (enough for
						     the first frame to paint), so cards arriving mid-scroll
						     never flash a half-rendered frame. CSS animation is
						     re-triggered every time the {#if} re-mounts the div. -->
						<div class="canvas-fade-in absolute inset-0">
							{#await getCanvasModule(item.handle) then CanvasComp}
								{#if item.handle === 'self'}
									<CanvasComp
										gallery
										invert
										showLetters={false}
										imageSrc="/assets/self-hero-mobile.webp"
										scale={20}
										fit="cover"
									/>
								{:else if item.handle === 'deana'}
									<CanvasComp />
								{:else if item.handle === 'shelf'}
									<!-- Cream (--white) blobs on the dark card background — read as
									     bright glowing forms regardless of which book is featured. -->
									<CanvasComp color={[245 / 255, 244 / 255, 240 / 255]} />
								{:else if item.handle === 'anything-but-analog'}
									<!-- Card-scale particle field, 1500 dots in brand --black
									     (rgb 26,26,20) so the homepage tile reads as a preview
									     of the day21 ABA sketch palette. -->
									<CanvasComp
										countOverride={13000}
										hideText
										pointSize={1}
										repelRadius={40}
										lowDpr
										color={[26, 26, 20]}
									/>
								{:else if item.handle === 'thoughts'}
									<CanvasComp slug="30" active={inView(i)} interactive={false} />
								{:else}
									<!-- sounds: the last handle left -->
									<CanvasComp fixed={false} />
								{/if}
							{/await}
						</div>
					{/if}
				</div>
				<!-- label: below the image, full width, centered. Palette alternates
				     per card and stays put on hover — only the ring changes. -->
				<div
					data-card-label
					class="flex flex-1 items-center justify-center px-3 text-center font-display text-sm uppercase tracking-meta sm:text-base lg:text-lg {cream
						? 'bg-white text-black'
						: 'bg-black text-white'}"
				>
					{#if item.handle === 'deana'}
						<DanaLabel />
					{:else}
						{item.label}
					{/if}
				</div>
				<!-- Border overlay: transparent ring at rest; on hover the ring
				     adopts the card's label-bg color so border and label read
				     as the same hue. Inset so it paints crisply over the
				     canvas + label. -->
				<div
					class="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-transparent ring-inset transition-shadow duration-700 {cream
						? 'group-hover:ring-white'
						: 'group-hover:ring-black'}"
				></div>
			</a>
		{/each}
	</div>
</section>

<style>
	/* The card clips its square-cornered canvas into a rounded shape with
	   overflow: hidden, but it also takes a transform on hover. A rounded clip
	   on a TRANSFORMED ancestor is applied at the compositing layer, and both
	   Chrome and Safari let the child bleed a hairline past the corner there —
	   and flicker the clip entirely as the layer is promoted on transition
	   start and demoted on end.
	   will-change, NOT transform: translateZ(0). A base transform here has the
	   same specificity as Tailwind's hover:[transform:...] rule and loads from a
	   later stylesheet, so it silently won and the hover rotate stopped applying
	   entirely. will-change promotes the layer without occupying the transform
	   property, so hover still animates.
	   backface-visibility pins the rasterisation on the Safari path. */
	.gallery-card {
		will-change: transform;
		backface-visibility: hidden;
	}

	/* 200 ms delay gives the canvas time to land its first paint so the
	   fade reveals real content, not a blank backdrop. 500 ms is short
	   enough that a card scrolling past doesn't feel like it lingers. */
	.canvas-fade-in {
		animation: gallery-card-canvas-in 500ms ease-out 200ms forwards;
		opacity: 0;
	}
	@keyframes gallery-card-canvas-in {
		to {
			opacity: 1;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.canvas-fade-in {
			animation: none;
			opacity: 1;
		}
	}
</style>

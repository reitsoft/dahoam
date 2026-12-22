<!-- src/lib/components/energy/Jahr.svelte -->
<script lang="ts">
	import ChartNoAxesColumnIncreasing from '@lucide/svelte/icons/chart-no-axes-column-increasing';
	import TrendingUp from '@lucide/svelte/icons/trending-up';

	// Erlaubt auch `null` für zukünftige/unvollständige Monate
	let { data = [] }: { data?: (number | null)[] } = $props();

	const MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

	// --color-teal-500
	const TEAL_HEX = '#2a9db8';

	const fmt = (v: number, stellen = 0) =>
		v.toLocaleString('de-DE', { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

	const verbrauchGesamt = $derived(data.reduce((sum: number, v) => sum + (v ?? 0), 0));

	// Monatsdurchschnitt nur über Monate mit Daten
	const avgMonat = $derived.by(() => {
		const aktiv = data.filter((v): v is number => v !== null && v > 0);
		return aktiv.length === 0 ? 0 : verbrauchGesamt / aktiv.length;
	});

	const skalaMax = $derived(Math.max(1, ...data.map((v) => v ?? 0)));

	// Aktiver Index für Hover (Maus) oder Tippen (Touch)
	let aktivIndex = $state<number | null>(null);
	let diagrammEl = $state<HTMLDivElement | null>(null);

		
		// Wechselt nach dem Mounten auf true, damit die Balken beim Laden hochwachsen
		let eingeblendet = $state(false);
		
		const aktiverWert = $derived(aktivIndex === null ? null : (data[aktivIndex] ?? null));
		
		const betreten = (e: PointerEvent, index: number) => {
			if (e.pointerType === 'mouse') aktivIndex = index;
		};
		const verlassen = (e: PointerEvent) => {
			if (e.pointerType === 'mouse') aktivIndex = null;
		};
		const tippen = (e: PointerEvent, index: number) => {
			if (e.pointerType !== 'mouse') aktivIndex = aktivIndex === index ? null : index;
		};
		
		// Position des Tooltips in Prozent der Diagrammfläche
		const tooltipX = $derived(((aktivIndex ?? 0) + 0.5) / 12 * 100);
		const tooltipY = $derived((1 - (aktiverWert ?? 0) / skalaMax) * 100);
		
	$effect(() => {
		const frame = requestAnimationFrame(() => (eingeblendet = true));
		return () => cancelAnimationFrame(frame);
	});

	// Tippen außerhalb des Diagramms hebt die Auswahl auf
	$effect(() => {
		if (aktivIndex === null) return;
		const ausserhalb = (e: PointerEvent) => {
			if (diagrammEl && e.target instanceof Node && !diagrammEl.contains(e.target)) {
				aktivIndex = null;
			}
		};
		document.addEventListener('pointerdown', ausserhalb);
		return () => document.removeEventListener('pointerdown', ausserhalb);
	});

	// SVG-Geometrie (Monatsnamen sitzen als HTML darunter)
	const CHART_H = 112;
	const SLOT_W = 30;
	const GAP = 6;
	const BAR_W = SLOT_W - GAP;
	const VB_W = 12 * SLOT_W;
</script>

<!-- Ohne Kartenrahmen, Überschrift und Werte-Zeile wie bei Verbrauch, Monat und den Geräten.
     Kompakt, schrumpft aber bei wenig Platz: der Chart gibt Höhe ab (min. 5rem), Kopf und Werte nicht. -->
<section class="relative flex max-h-full min-h-0 w-full flex-col gap-3 px-1 py-2">
	<!-- Kopfzeile: Titel links, aktiver Monatswert rechts.
	     pr-28 hält Platz für den Umschalter Monat/Jahr frei. -->
	<div class="flex shrink-0 items-center justify-between gap-3">
		<h2 class="shrink-0 text-xs font-light tracking-[0.22em] text-cream-300 uppercase">
			Jahresverbrauch
		</h2>
	</div>

	<!-- Werte-Zeile: Gesamt | Ø pro Monat -->
	<div class="grid shrink-0 grid-cols-2 divide-x divide-ink-800">
		<div class="px-3 text-center">
			<div
				class="flex items-center justify-center gap-2 text-2xl font-semibold text-cream-100 tabular-nums"
			>
				<ChartNoAxesColumnIncreasing class="h-5 w-5 shrink-0 stroke-[1.75] text-cream-300/70" />
				<span>
					{fmt(verbrauchGesamt)}<span class="ml-1 text-sm font-light text-cream-300">kWh</span>
				</span>
			</div>
			<div class="mt-0.5 text-xs font-light tracking-wide text-cream-300/70">Gesamt</div>
		</div>
		<div class="px-3 text-center">
			<div
				class="flex items-center justify-center gap-2 text-2xl font-semibold text-teal-500 tabular-nums"
			>
				<TrendingUp class="h-5 w-5 shrink-0 stroke-[1.75]" />
				<span>
					{fmt(avgMonat)}<span class="ml-1 text-sm font-light text-cream-300">kWh</span>
				</span>
			</div>
			<div class="mt-0.5 text-xs font-light tracking-wide text-cream-300/70">Ø pro Monat</div>
		</div>
	</div>

	<!-- Balkendiagramm als SVG (ohne Chart.js) -->
	<div bind:this={diagrammEl} class="relative flex h-32 min-h-20 w-full shrink flex-col select-none">
	<div class="relative flex min-h-0 flex-1 flex-col">
		<svg
			viewBox="0 0 {VB_W} {CHART_H}"
			preserveAspectRatio="none"
			class="min-h-0 w-full flex-1 overflow-visible"
			role="img"
			aria-label="Verbrauch je Monat im aktuellen Jahr"
		>
			<defs>
				<linearGradient id="grad-jahr" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stop-color={TEAL_HEX} stop-opacity="1" />
					<stop offset="100%" stop-color={TEAL_HEX} stop-opacity="0.2" />
				</linearGradient>
			</defs>

			{#each MONATE as monat, i (monat)}
				{@const wert = data[i] ?? null}
				{@const hoehe =
					wert !== null && wert > 0 && eingeblendet ? Math.max(1, (wert / skalaMax) * CHART_H) : 0}

				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<g
					class="cursor-pointer transition-opacity duration-150 motion-reduce:transition-none"
					opacity={aktiverWert !== null && aktivIndex !== i ? 0.35 : 1}
					onpointerenter={(e) => betreten(e, i)}
					onpointerleave={verlassen}
					onpointerdown={(e) => tippen(e, i)}
				>
					<title>{monat} · {wert === null ? 'Keine Daten' : `${fmt(wert, 1)} kWh`}</title>

					<!-- Hit-Area über die volle Höhe für einfaches Tippen -->
					<rect x={i * SLOT_W} y="0" width={SLOT_W} height={CHART_H} fill="transparent" />

					{#if wert !== null && wert > 0}
						<rect
							x={i * SLOT_W + GAP / 2}
							y={CHART_H - hoehe}
							width={BAR_W}
							height={hoehe}
							rx="4"
							fill={aktivIndex === i ? TEAL_HEX : 'url(#grad-jahr)'}
							class="balken-anim"
							style:transition-delay="{i * 30}ms"
						/>
					{/if}
				</g>
			{/each}
		</svg>
		{#if aktivIndex !== null && aktiverWert !== null}
		<div
			class="card-raised pointer-events-none absolute z-20 px-2 py-1 text-[11px] whitespace-nowrap text-cream-100 tabular-nums"
			style="left: {tooltipX}%; top: {tooltipY}%; transform: translate(-{tooltipX}%, calc(-100% - 6px));"
		>
			{MONATE[aktivIndex]} · {fmt(aktiverWert, 1)} kWh
		</div>
	{/if}
</div>

		<div class="mt-1 flex shrink-0 text-[10px] leading-none text-cream-300/60">
			{#each MONATE as monat (monat)}
				<div class="min-w-0 flex-1 text-center">{monat}</div>
			{/each}
		</div>
	</div>
</section>

<style>
	.balken-anim {
		transition:
			y 520ms cubic-bezier(0.22, 1, 0.36, 1),
			height 520ms cubic-bezier(0.22, 1, 0.36, 1);
	}

	@media (prefers-reduced-motion: reduce) {
		.balken-anim {
			transition: none;
		}
	}
</style>
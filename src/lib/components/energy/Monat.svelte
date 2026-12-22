<!-- src/lib/components/energy/Monat.svelte -->
<script lang="ts">
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import Calendar from '@lucide/svelte/icons/calendar';

	// netzbezug: kWh aus dem Netz, pv: kWh Eigenverbrauch aus der PV (null = noch keine Daten)
	let {
		verbrauchProTag
	}: {
		verbrauchProTag: { tag: number; netzbezug: number | null; pv: number | null }[];
	} = $props();

	// Gleiche Farben wie bei Verbrauch: Netz = Teal, PV = Orange
	const NETZ_HEX = '#2a9db8';
	const PV_HEX = '#e2672f';

	// Der Max-Tag wird hervorgehoben: Netz-Segment in Orange, PV-Segment (falls vorhanden) in Amber
	const MAX_NETZ_HEX = '#e2672f';
	const MAX_PV_HEX = '#f8a85c';

	const fmt = (v: number, stellen = 1) =>
		v.toLocaleString('de-DE', { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

	const hatPv = $derived(verbrauchProTag.some((d) => d.pv !== null));

	// Gesamtverbrauch je Tag = Netzbezug + PV-Anteil (null, wenn für den Tag nichts vorliegt)
	const tagesSummen = $derived(
		verbrauchProTag.map((d) =>
			d.netzbezug === null && d.pv === null ? null : (d.netzbezug ?? 0) + (d.pv ?? 0)
		)
	);

	const verbrauchMonat = $derived(
		Math.round(tagesSummen.reduce((sum: number, v) => sum + (v ?? 0), 0) * 10) / 10
	);

	// Höchster Tagesverbrauch des Monats
	const maxVerbrauch = $derived(Math.max(0, ...tagesSummen.filter((v): v is number => v !== null)));

	// Index des Tages mit dem höchsten Verbrauch (-1, wenn es keinen gibt)
	const maxIndex = $derived(maxVerbrauch > 0 ? tagesSummen.indexOf(maxVerbrauch) : -1);

	const skalaMax = $derived(maxVerbrauch > 0 ? maxVerbrauch : 1);

	// Aktiver Index für Hover (Maus) oder Tippen (Touch)
	let aktivIndex = $state<number | null>(null);
	let diagrammEl = $state<HTMLDivElement | null>(null);

	// Startet auf false und wechselt nach dem Mounten auf true, damit die Balken beim Laden hochwachsen
	let eingeblendet = $state(false);

	const aktiveDaten = $derived.by(() => {
		if (aktivIndex === null) return null;
		const d = verbrauchProTag[aktivIndex];
		if (!d) return null;
		if (d.netzbezug === null && d.pv === null) return null;
		const netz = d.netzbezug ?? 0;
		const pv = d.pv ?? 0;
		return {
			tag: d.tag,
			netz,
			pv,
			gesamt: Math.round((netz + pv) * 10) / 10
		};
	});

	const betreten = (e: PointerEvent, index: number) => {
		if (e.pointerType === 'mouse') aktivIndex = index;
	};
	const verlassen = (e: PointerEvent) => {
		if (e.pointerType === 'mouse') aktivIndex = null;
	};
	const tippen = (e: PointerEvent, index: number) => {
		if (e.pointerType !== 'mouse') {
			aktivIndex = aktivIndex === index ? null : index;
		}
	};

	$effect(() => {
		const frame = requestAnimationFrame(() => {
			eingeblendet = true;
		});
		return () => cancelAnimationFrame(frame);
	});

	$effect(() => {
		if (aktivIndex === null) return;

		const handleDocPointerDown = (e: PointerEvent) => {
			const target = e.target;
			if (diagrammEl && target instanceof Node && !diagrammEl.contains(target)) {
				aktivIndex = null;
			}
		};

		document.addEventListener('pointerdown', handleDocPointerDown);
		return () => {
			document.removeEventListener('pointerdown', handleDocPointerDown);
		};
	});

	// SVG-Geometrie für die Balken (labels sitzen als HTML darunter)
	const ANZAHL = $derived(Math.max(1, verbrauchProTag.length));
	const CHART_H = 112;
	const SLOT_W = 12;
	const GAP = 3;
	const BAR_W = SLOT_W - GAP;
	const VB_W = $derived(ANZAHL * SLOT_W);
	const tooltipX = $derived(((aktivIndex ?? 0) + 0.5) / ANZAHL * 100);
	const tooltipY = $derived((1 - (aktiveDaten?.gesamt ?? 0) / skalaMax) * 100);
</script>

<!-- Ohne Kartenrahmen, Überschrift und Werte-Zeile wie bei Verbrauch und den Geräten.
     Kompakt, schrumpft aber bei wenig Platz: der Chart gibt Höhe ab (min. 5rem), Kopf und Werte nicht. -->
<section class="relative flex max-h-full min-h-0 w-full flex-col gap-3 px-1 py-2">
	<!-- Kopfzeile: Titel links, Legende oder aktive Tageswerte rechts -->
	<div class="flex shrink-0 items-center justify-between gap-3">
		<h2 class="shrink-0 text-xs font-light tracking-[0.22em] text-cream-300 uppercase">Aktueller Monat</h2>

		{#if hatPv}
	<div class="flex items-center gap-3 text-xs font-light text-cream-300/70">
		<span class="flex items-center gap-1.5">
			<span class="h-2 w-2 rounded-full bg-teal-500"></span>Netz
		</span>
		<span class="flex items-center gap-1.5">
			<span class="h-2 w-2 rounded-full bg-orange-500"></span>PV
		</span>
	</div>
{/if}
	</div>

	<!-- Werte-Zeile: Gesamt | Max. Tageswert, wie bei Verbrauch -->
	<div class="grid shrink-0 grid-cols-2 divide-x divide-ink-800">
		<div class="px-3 text-center">
			<div
				class="flex items-center justify-center gap-2 text-2xl font-semibold text-cream-100 tabular-nums"
			>
				<Calendar class="h-5 w-5 shrink-0 stroke-[1.75] text-cream-300/70" />
				<span>
					{fmt(verbrauchMonat)}<span class="ml-1 text-sm font-light text-cream-300">kWh</span>
				</span>
			</div>
			<div class="mt-0.5 text-xs font-light tracking-wide text-cream-300/70">Gesamt</div>
		</div>
		<div class="px-3 text-center">
			<div
				class="flex items-center justify-center gap-2 text-2xl font-semibold text-orange-500 tabular-nums"
			>
				<TrendingUp class="h-5 w-5 shrink-0 stroke-[1.75]" />
				<span>
					{fmt(maxVerbrauch)}<span class="ml-1 text-sm font-light text-cream-300">kWh</span>
				</span>
			</div>
			<div class="mt-0.5 text-xs font-light tracking-wide text-cream-300/70">Max. Tageswert</div>
		</div>
	</div>

	<!-- Gestapeltes Balkendiagramm als SVG (ohne Chart.js) -->
	<div
		bind:this={diagrammEl}
		class="relative flex h-32 min-h-20 w-full shrink flex-col select-none"
	>
	<div class="relative flex min-h-0 flex-1 flex-col">
		<svg
			viewBox="0 0 {VB_W} {CHART_H}"
			preserveAspectRatio="none"
			class="min-h-0 w-full flex-1 overflow-visible"
			role="img"
			aria-label="Tagesverbrauch im aktuellen Monat"
		>
			<defs>
				<linearGradient id="grad-netz" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stop-color={NETZ_HEX} stop-opacity="1" />
					<stop offset="100%" stop-color={NETZ_HEX} stop-opacity="0.2" />
				</linearGradient>
				<linearGradient id="grad-pv" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stop-color={PV_HEX} stop-opacity="1" />
					<stop offset="100%" stop-color={PV_HEX} stop-opacity="0.25" />
				</linearGradient>
				<linearGradient id="grad-max-netz" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stop-color={MAX_NETZ_HEX} stop-opacity="1" />
					<stop offset="100%" stop-color={MAX_NETZ_HEX} stop-opacity="0.2" />
				</linearGradient>
				<linearGradient id="grad-max-pv" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stop-color={MAX_PV_HEX} stop-opacity="1" />
					<stop offset="100%" stop-color={MAX_PV_HEX} stop-opacity="0.25" />
				</linearGradient>
			</defs>

			<!-- Hintergrund zum Zurücksetzen auf Touch -->
			<rect
				x="0"
				y="0"
				width={VB_W}
				height={CHART_H}
				fill="transparent"
				role="presentation"
				onpointerdown={() => (aktivIndex = null)}
			/>

			{#each verbrauchProTag as d, i (d.tag)}
				{@const netz = d.netzbezug ?? 0}
				{@const pv = d.pv ?? 0}
				{@const hatDaten = d.netzbezug !== null || d.pv !== null}
				{@const istMax = i === maxIndex}
				{@const istAktiv = aktivIndex === i}
				{@const gedimmt = aktivIndex !== null && !istAktiv}
				{@const x = i * SLOT_W + GAP / 2}
				{@const netzH = hatDaten && eingeblendet ? (netz / skalaMax) * CHART_H : 0}
				{@const pvH = hatDaten && eingeblendet ? (pv / skalaMax) * CHART_H : 0}
				{@const netzY = CHART_H - netzH}
				{@const pvY = netzY - pvH}
				{@const verzoegerung = Math.min(i * 16, 360)}
				{@const netzFill = istAktiv
					? istMax
						? MAX_NETZ_HEX
						: NETZ_HEX
					: istMax
						? 'url(#grad-max-netz)'
						: 'url(#grad-netz)'}
				{@const pvFill = istAktiv
					? istMax
						? MAX_PV_HEX
						: PV_HEX
					: istMax
						? 'url(#grad-max-pv)'
						: 'url(#grad-pv)'}
				{@const tooltipText = hatDaten
					? `Tag ${d.tag} · Netz: ${fmt(netz)} kWh${hatPv ? ` · PV: ${fmt(pv)} kWh · Gesamt: ${fmt(netz + pv)} kWh` : ''}`
					: `Tag ${d.tag} · Keine Daten`}

				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<g
					class="cursor-pointer transition-opacity duration-150 motion-reduce:transition-none"
					opacity={gedimmt ? 0.35 : 1}
					onpointerenter={(e) => betreten(e, i)}
					onpointerleave={verlassen}
					onpointerdown={(e) => {
						e.stopPropagation();
						tippen(e, i);
					}}
				>
					<title>{tooltipText}</title>

					<!-- Hit-Area über die volle Höhe für einfaches Tippen -->
					<rect x={i * SLOT_W} y="0" width={SLOT_W} height={CHART_H} fill="transparent" />

					{#if hatDaten && netz > 0}
						<rect
							x={x}
							y={netzY}
							width={BAR_W}
							height={eingeblendet ? Math.max(1, netzH) : 0}
							rx="2.5"
							fill={netzFill}
							class="balken-anim"
							style:transition-delay="{eingeblendet ? verzoegerung : 0}ms"
						/>
					{/if}

					{#if hatDaten && pv > 0}
						<rect
							x={x}
							y={pvY}
							width={BAR_W}
							height={eingeblendet ? Math.max(1, pvH) : 0}
							rx="2.5"
							fill={pvFill}
							class="balken-anim"
							style:transition-delay="{eingeblendet ? verzoegerung + 40 : 0}ms"
						/>
					{/if}
				</g>
			{/each}
		</svg>
		{#if aktiveDaten}
		<div
			class="card-raised pointer-events-none absolute z-20 px-2 py-1 text-[11px] whitespace-nowrap text-cream-100 tabular-nums"
			style="left: {tooltipX}%; top: {tooltipY}%; transform: translate(-{tooltipX}%, calc(-100% - 6px));"
		>
			Tag {aktiveDaten.tag} · {fmt(aktiveDaten.gesamt)} kWh
			{#if hatPv}
				<div class="text-cream-300">
					Netz {fmt(aktiveDaten.netz)} · PV {fmt(aktiveDaten.pv)}
				</div>
			{/if}
		</div>
	{/if}
</div>

		<!-- X-Achse: 1. Tag und jeder 5. Tag -->
		<div class="mt-1 flex shrink-0 text-[10px] leading-none text-cream-300/60 tabular-nums">
			{#each verbrauchProTag as d (d.tag)}
				<div class="min-w-0 flex-1 text-center">
					{#if d.tag === 1 || d.tag % 5 === 0}
						{d.tag}
					{/if}
				</div>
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
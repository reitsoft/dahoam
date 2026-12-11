<!-- src/lib/components/energy/Zaehler.svelte -->
<script lang="ts">
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Zap from '@lucide/svelte/icons/zap';
	import BottomDrawer from '$lib/components/BottomDrawer.svelte';
	import type { ZaehlerDaten } from '$lib/server/stromzaehler';

	let {
		zaehlerstand,
		daten = null
	}: {
		zaehlerstand: number | null;
		daten?: ZaehlerDaten | null;
	} = $props();

	let drawerOffen = $state(false);

	function fmt(v: number | null | undefined, stellen: number): string {
		if (v === null || v === undefined || Number.isNaN(v)) return '—';
		return v.toLocaleString('de-DE', {
			minimumFractionDigits: stellen,
			maximumFractionDigits: stellen
		});
	}

	// Zählwerk: 5 Vorkommastellen (mit führenden Nullen) + 1 Nachkommastelle.
	// Führende Nullen werden abgedunkelt, die letzte Vorkommastelle bleibt immer sichtbar.
	let digits = $derived.by(() => {
		if (zaehlerstand === null || Number.isNaN(zaehlerstand)) {
			return {
				integer: ['—', '—', '—', '—', '—'].map((z) => ({ z, dim: false })),
				decimal: '—'
			};
		}
		const fixed = Math.max(0, zaehlerstand).toFixed(1);
		const [intPart, decPart] = fixed.split('.');
		const ziffern = intPart.padStart(5, '0').slice(-5).split('');
		let fuehrend = true;
		return {
			integer: ziffern.map((z, i) => {
				if (z !== '0' || i === ziffern.length - 1) fuehrend = false;
				return { z, dim: fuehrend };
			}),
			decimal: decPart
		};
	});

	let spannungen = $derived([
		{ phase: 'L1', wert: daten?.voltageL1 ?? null },
		{ phase: 'L2', wert: daten?.voltageL2 ?? null },
		{ phase: 'L3', wert: daten?.voltageL3 ?? null }
	]);

	// Unsymmetrie = größte Differenz zwischen den Phasenspannungen
	let unsymmetrie = $derived.by(() => {
		const w = spannungen.map((s) => s.wert).filter((v): v is number => v !== null);
		return w.length === 3 ? Math.max(...w) - Math.min(...w) : null;
	});

	let stand = $derived(
		daten?.zeit
			? new Date(daten.zeit).toLocaleTimeString('de-DE', {
					hour: '2-digit',
					minute: '2-digit',
					second: '2-digit'
				})
			: '—'
	);
</script>

<!-- Ohne Kartenrahmen, Überschrift und Pille wie bei Verbrauch, Wärme und den Geräten.
     Kompakt: nimmt nur die eigene Höhe. -->
<section class="relative flex w-full flex-col gap-3 px-1 py-2">
	<!-- kopfzeile -->
	<div class="flex items-center justify-between">
		<h2 class="text-xs font-light tracking-[0.22em] text-cream-300 uppercase">Stromzähler</h2>

		<button
			type="button"
			onclick={() => (drawerOffen = true)}
			aria-label="Zählerdetails öffnen"
			aria-haspopup="dialog"
			class="flex h-7 cursor-pointer touch-manipulation items-center rounded-full px-3 text-cream-300 transition-transform [-webkit-tap-highlight-color:transparent] active:scale-95"
			style="
				background-image: linear-gradient(145deg, #2d2e34 0%, #212227 100%);
				box-shadow:
					inset 0 1px 0 rgb(255 255 255 / 0.08),
					inset 0 0 0 1px rgb(255 255 255 / 0.03),
					0 2px 4px rgb(var(--shadow-rgb) / 0.5),
					0 6px 12px rgb(var(--shadow-rgb) / 0.4);
			"
		>
			<Ellipsis class="h-4 w-4 stroke-2" />
		</button>
	</div>

	<!-- Zählerstand: große Ziffern, führende Nullen gedimmt, Nachkommastelle in Orange -->
	<div class="flex items-center gap-4">
		<Zap class="h-9 w-9 shrink-0 stroke-[1.25] text-orange-500" />

		<div class="flex min-w-0 flex-1 items-center justify-between gap-3">
	<!-- Zählerstand -->
	<div
		class="flex min-w-0 items-baseline font-semibold tabular-nums"
		role="img"
		aria-label="Zählerstand {fmt(zaehlerstand, 1)} Kilowattstunden"
	>
		{#each digits.integer as d, i (i)}
			<span
				class="zaehler-ziffer text-3xl leading-none sm:text-4xl {d.dim
					? 'text-cream-300/25'
					: 'text-cream-100'}"
			>
				{d.z}
			</span>
		{/each}
		<span class="text-3xl leading-none text-cream-300/70 sm:text-4xl">,</span>
		<span class="zaehler-ziffer text-3xl leading-none text-orange-500 sm:text-4xl">
			{digits.decimal}
		</span>
		<span class="ml-1.5 text-sm font-light text-cream-300">kWh</span>
	</div>

	<!-- Aktuelle Leistung: rechts -->
    {#if daten?.power != null}
        <div class="shrink-0 pr-3 text-right leading-tight">
            <div class="text-2xl font-semibold text-cream-100 tabular-nums">
                {fmt(daten.power, 0)}<span class="ml-1 text-xs font-light text-cream-300">W</span>
            </div>
        </div>
    {/if}
</div>
	</div>
</section>

<BottomDrawer bind:open={drawerOffen} title="Stromzähler">
	<!-- Zählerstände -->
	<section class="flex flex-col gap-2">
		<h3 class="text-[10px] font-bold tracking-wide text-cream-300/60 uppercase">Zählerstände</h3>
		<div class="grid grid-cols-2 gap-2">
			<div class="tile-paper px-3 py-2">
				<div class="text-xs text-cream-300/70">Bezug</div>
				<div class="text-lg font-bold text-cream-100 tabular-nums">
					{fmt(daten?.importActive, 3)}
					<span class="text-xs font-normal text-cream-300/60">kWh</span>
				</div>
			</div>
			<div class="tile-paper px-3 py-2">
				<div class="text-xs text-cream-300/70">Einspeisung</div>
				<div class="text-lg font-bold text-cream-100 tabular-nums">
					{fmt(daten?.exportActive, 3)}
					<span class="text-xs font-normal text-cream-300/60">kWh</span>
				</div>
			</div>
		</div>
	</section>

	<!-- Leistung -->
	<section class="flex flex-col gap-2">
		<h3 class="text-[10px] font-bold tracking-wide text-cream-300/60 uppercase">Leistung</h3>
		<div class="tile-paper px-3 py-2">
			<div class="text-xs text-cream-300/70">Aktuell gesamt</div>
			<div class="text-lg font-bold text-cream-100 tabular-nums">
				{fmt(daten?.power, 0)}
				<span class="text-xs font-normal text-cream-300/60">W</span>
			</div>
		</div>
	</section>

	<!-- Spannungen -->
	<section class="flex flex-col gap-2">
		<h3 class="text-[10px] font-bold tracking-wide text-cream-300/60 uppercase">Spannung</h3>
		<div class="grid grid-cols-3 gap-2">
			{#each spannungen as s (s.phase)}
				<div class="tile-paper px-3 py-2">
					<div class="text-xs text-cream-300/70">{s.phase}</div>
					<div class="text-lg font-bold text-cream-100 tabular-nums">
						{fmt(s.wert, 1)}
						<span class="text-xs font-normal text-cream-300/60">V</span>
					</div>
				</div>
			{/each}
		</div>
		<p class="text-xs text-cream-300/60">Unsymmetrie: {fmt(unsymmetrie, 1)} V</p>
	</section>

	<p class="text-center text-xs text-cream-300/60">Stand: {stand}</p>
</BottomDrawer>

<style>
	/* Feste Ziffernbreite: nichts springt, wenn sich eine Stelle ändert */
	.zaehler-ziffer {
		display: inline-block;
		width: 0.62em;
		text-align: center;
	}
</style>
<!-- $lib/components/home/Waerme.svelte -->
<script lang="ts">
	import { onMount } from 'svelte';
	import type { HausKarte } from '$lib/server/ebus';
	import Drawer from '$lib/components/BottomDrawer.svelte';
	import WetterDrawer from '$lib/components/weather/WetterDrawer.svelte';
	import Droplets from '@lucide/svelte/icons/droplets';
	import Thermometer from '@lucide/svelte/icons/thermometer';

	let { initial }: { initial: HausKarte } = $props();

	// Startwerte vom Server, danach überschreibt der zyklische Abruf sie
	let live = $state<HausKarte | null>(null);
	const d = $derived(live ?? initial);

	const fmt = (n: number | null, stellen = 1) =>
		n === null
			? '–'
			: n.toLocaleString('de-DE', { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
	const mitEinheit = (n: number | null, einheit: string, stellen = 1) =>
		n === null ? '–' : `${fmt(n, stellen)} ${einheit}`;

	const gruppen = $derived([
		{
			titel: 'Heizkreis',
			werte: [
				{ label: 'Vorlauf', wert: mitEinheit(d.vorlaufTemp, '°C') },
				{ label: 'Vorlauf Soll', wert: mitEinheit(d.vorlaufSollTemp, '°C') },
				{ label: 'Rücklauf', wert: mitEinheit(d.ruecklaufTemp, '°C') },
				{ label: 'Spreizung', wert: mitEinheit(d.spreizung, 'K') },
				{ label: 'Raum Ist', wert: mitEinheit(d.raumTemp, '°C') },
				{ label: 'Raum Soll', wert: mitEinheit(d.raumSollTemp, '°C') }
			]
		},
		{
			titel: 'Wärmepumpe',
			werte: [
				{ label: 'Verdichter', wert: mitEinheit(d.verdichterDrehzahl, '%', 0) },
				{ label: 'COP', wert: fmt(d.cop) },
				{ label: 'Wärmeleistung', wert: mitEinheit(d.waermeleistungKw, 'kW', 2) },
				{ label: 'Stromaufnahme', wert: mitEinheit(d.leistungsaufnahmeKw, 'kW', 2) }
			]
		},
		{
			titel: 'Anlage',
			werte: [
				{ label: 'Volumenstrom', wert: mitEinheit(d.volumenstrom, 'l/h', 0) },
				{ label: 'Wasserdruck', wert: mitEinheit(d.wasserdruck, 'bar', 2) }
			]
		}
	]);

	let heizungOffen = $state(false);
	let wetterOffen = $state(false);

	// Außentemperatur: unter 12 °C teal, über 18 °C orange, dazwischen stufenlos gemischt
	function aussenFarbe(t: number | null) {
		if (t === null) return undefined;
		const anteil = Math.min(Math.max((t - 12) / 6, 0), 1);
		return `color-mix(in oklch, var(--color-orange-500) ${anteil * 100}%, var(--color-teal-500))`;
	}

	onMount(() => {
		const laden = async () => {
			try {
				const res = await fetch('/api/ebus/haus');
				if (res.ok) live = await res.json();
			} catch {
				// Netzwerkfehler: letzten Stand behalten
			}
		};
		laden();
		const timer = setInterval(laden, 10_000);
		return () => clearInterval(timer);
	});
</script>

<!-- Wärme: Raumtemperatur und Warmwasser, Überschrift wie bei Verbrauch und Haustür -->
<div class="mt-9 mb-4 flex w-full flex-col gap-5">
	<div class="flex items-center justify-between px-1">
		<h2 class="text-xs font-light tracking-[0.22em] text-cream-300 uppercase">Wärme</h2>

		<!-- Außentemperatur: Tippen öffnet das Wetter -->
		<button
			type="button"
			onclick={() => (wetterOffen = true)}
			aria-label="Wetter anzeigen"
			aria-haspopup="dialog"
			class="flex h-7 cursor-pointer touch-manipulation items-center rounded-full px-3 text-[13px] font-semibold tracking-wide tabular-nums transition-transform [-webkit-tap-highlight-color:transparent] active:scale-95"
			style="
				background-image: linear-gradient(145deg, #2d2e34 0%, #212227 100%);
				box-shadow:
					inset 0 1px 0 rgb(255 255 255 / 0.08),
					inset 0 0 0 1px rgb(255 255 255 / 0.03),
					0 2px 4px rgb(var(--shadow-rgb) / 0.5),
					0 6px 12px rgb(var(--shadow-rgb) / 0.4);
			"
		>
			<span style:color={aussenFarbe(d.aussenTemp)}>{fmt(d.aussenTemp)}°</span>
		</button>
	</div>

	<div class="mx-auto grid w-full max-w-xs grid-cols-2 gap-4 px-1">
		<!-- Raumtemperatur: Tippen öffnet die Heizungsdetails; Icon orange, solange der Verdichter läuft -->
		<button
			type="button"
			onclick={() => (heizungOffen = true)}
			aria-label="Heizungsdetails anzeigen"
			aria-haspopup="dialog"
			class="flex cursor-pointer touch-manipulation items-start gap-3 text-left transition-transform [-webkit-tap-highlight-color:transparent] active:scale-95"
		>
			<Thermometer
				class="mt-0.5 h-9 w-9 shrink-0 stroke-[1.25] transition-colors {d.kompressorAn
					? 'text-orange-500'
					: 'text-cream-300/60'}"
			/>
			<div>
				<div class="text-3xl leading-none font-bold text-cream-100 tabular-nums">
					{fmt(d.raumTemp)}<span class="ml-1 align-top text-xs font-light text-cream-300">°C</span>
				</div>
				<div class="mt-1.5 text-sm text-cream-100">Temperatur</div>
			</div>
		</button>

		<!-- Warmwasser (nur Anzeige): Icon orange bei Warmwasserbereitung -->
		<div class="flex items-start gap-3">
			<Droplets
				class="mt-0.5 h-9 w-9 shrink-0 stroke-[1.25] transition-colors {d.warmwasserAufbereitung
					? 'text-orange-500'
					: 'text-cream-300/60'}"
			/>
			<div>
				<div class="text-3xl leading-none font-bold text-cream-100 tabular-nums">
					{fmt(d.warmwasserTemp)}<span class="ml-1 align-top text-xs font-light text-cream-300"
						>°C</span
					>
				</div>
				<div class="mt-1.5 text-sm text-cream-100">Warmwasser</div>
			</div>
		</div>
	</div>
</div>

<Drawer bind:open={heizungOffen} title="Heizung">
	{#each gruppen as gruppe (gruppe.titel)}
		<section>
			<h3 class="mb-2 text-[10px] font-bold tracking-wide text-cream-300/60 uppercase">
				{gruppe.titel}
			</h3>
			<dl class="grid grid-cols-2 gap-2">
				{#each gruppe.werte as { label, wert } (label)}
					<div class="tile-paper px-3 py-2">
						<dt class="text-xs text-cream-300/70">{label}</dt>
						<dd class="text-lg font-bold text-cream-100 tabular-nums">{wert}</dd>
					</div>
				{/each}
			</dl>
		</section>
	{/each}
</Drawer>

<WetterDrawer bind:open={wetterOffen} />
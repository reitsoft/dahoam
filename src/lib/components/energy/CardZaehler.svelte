<!-- src/lib/components/energy/CardZaehler.svelte -->
<script lang="ts">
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

	// Zählwerk: 5 Vorkommastellen (mit führenden Nullen) + 1 Nachkommastelle
	let digits = $derived.by(() => {
		if (zaehlerstand === null || Number.isNaN(zaehlerstand)) {
			return { integer: ['—', '—', '—', '—', '—'], decimal: '—' };
		}
		const fixed = Math.max(0, zaehlerstand).toFixed(1);
		const [intPart, decPart] = fixed.split('.');
		return {
			integer: intPart.padStart(5, '0').slice(-5).split(''),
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

<div class="card-paper flex h-full flex-col justify-center p-3">
	<div class="flex items-center gap-4">
		<!-- Blitz-Icon: öffnet den Drawer -->
		<button
			type="button"
			onclick={() => (drawerOffen = true)}
			aria-label="Zählerdetails öffnen"
			class="tile-paper flex h-11 w-11 shrink-0 items-center justify-center border border-ink-700 text-orange-500 transition hover:border-ink-600 active:scale-95 active:bg-orange-500/20"
		>
			<Zap class="h-6 w-6" />
		</button>

		<div class="min-w-0 flex-1">
			<!-- Mechanisches Rollenzählwerk -->
			<div
				class="tile-paper inline-flex max-w-full items-stretch overflow-hidden border border-ink-800"
			>
				<!-- Vorkommastellen -->
				<div class="flex items-center gap-1 px-1.5 py-1">
					{#each digits.integer as digit, i (i)}
						<div
							class="relative flex h-8 w-6 items-center justify-center overflow-hidden rounded border border-ink-700 bg-ink-950 sm:h-9 sm:w-7"
						>
							<span class="font-mono text-lg font-bold text-cream-100 tabular-nums sm:text-xl">
								{digit}
							</span>
						</div>
					{/each}
				</div>

				<!-- Komma + Nachkommastelle -->
				<div class="relative flex items-center bg-orange-500 py-1 pr-2 pl-2">
					<span
						class="pointer-events-none absolute -left-1.5 bottom-0.5 z-10 text-xl leading-none font-black text-cream-100 select-none"
					>
						,
					</span>

					<div
						class="relative flex h-8 w-7 items-center justify-center overflow-hidden rounded border border-ink-800 bg-ink-950 sm:h-9 sm:w-8"
					>
						<span class="pr-1.5 font-mono text-lg font-bold text-cream-100 tabular-nums sm:text-xl">
							{digits.decimal}
						</span>

						<div
							class="pointer-events-none absolute inset-y-1 right-0.5 flex flex-col justify-between opacity-65"
						>
							<span class="h-[1px] w-1 bg-cream-300"></span>
							<span class="h-[1px] w-1.5 bg-cream-300"></span>
							<span class="h-[1px] w-1 bg-cream-300"></span>
							<span class="h-[1px] w-2 bg-cream-300"></span>
							<span class="h-[1px] w-1 bg-cream-300"></span>
							<span class="h-[1px] w-1.5 bg-cream-300"></span>
							<span class="h-[1px] w-1 bg-cream-300"></span>
						</div>
					</div>
				</div>

				<!-- Einheit -->
				<div
					class="flex items-center justify-center border-l border-ink-800 bg-ink-800 px-2.5 text-xs font-bold tracking-wide text-cream-100 sm:text-sm"
				>
					kWh
				</div>
			</div>
		</div>
	</div>
</div>

<BottomDrawer bind:open={drawerOffen} title="Stromzähler">
	<!-- Zählerstände -->
	<section class="flex flex-col gap-2">
		<h3 class="text-xs font-bold tracking-wide text-cream-300/60 uppercase">Zählerstände</h3>
		<div class="grid grid-cols-2 gap-2">
			<div class="tile-paper p-3">
				<div class="text-xs text-cream-300/70">Bezug</div>
				<div class="font-mono text-lg font-bold text-cream-100 tabular-nums">
					{fmt(daten?.importActive, 3)}
					<span class="text-xs font-normal text-cream-300/60">kWh</span>
				</div>
			</div>
			<div class="tile-paper p-3">
				<div class="text-xs text-cream-300/70">Einspeisung</div>
				<div class="font-mono text-lg font-bold text-cream-100 tabular-nums">
					{fmt(daten?.exportActive, 3)}
					<span class="text-xs font-normal text-cream-300/60">kWh</span>
				</div>
			</div>
		</div>
	</section>

	<!-- Leistung -->
	<section class="flex flex-col gap-2">
		<h3 class="text-xs font-bold tracking-wide text-cream-300/60 uppercase">Leistung</h3>
		<div class="tile-paper p-3">
			<div class="text-xs text-cream-300/70">Aktuell gesamt</div>
			<div class="font-mono text-lg font-bold text-cream-100 tabular-nums">
				{fmt(daten?.power, 0)}
				<span class="text-xs font-normal text-cream-300/60">W</span>
			</div>
		</div>
	</section>

	<!-- Spannungen -->
	<section class="flex flex-col gap-2">
		<h3 class="text-xs font-bold tracking-wide text-cream-300/60 uppercase">Spannung</h3>
		<div class="grid grid-cols-3 gap-2">
			{#each spannungen as s (s.phase)}
				<div class="tile-paper p-3">
					<div class="text-xs text-cream-300/70">{s.phase}</div>
					<div class="font-mono text-lg font-bold text-cream-100 tabular-nums">
						{fmt(s.wert, 1)}
						<span class="text-xs font-normal text-cream-300/60">V</span>
					</div>
				</div>
			{/each}
		</div>
		<p class="text-xs text-cream-300/60">
			Unsymmetrie: {fmt(unsymmetrie, 1)} V
		</p>
	</section>

	<p class="text-center text-xs text-cream-300/60">Stand: {stand}</p>
</BottomDrawer>
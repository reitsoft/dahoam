<!-- src/routes/energy/+page.svelte -->
<script lang="ts">
	import type { PageProps } from './$types';

	import Viewport from '$lib/components/Viewport.svelte';
	import AppHeader from '$lib/components/AppHeader.svelte';
	import Zaehler from '$lib/components/energy/Zaehler.svelte';
	import Monat from '$lib/components/energy/Monat.svelte';
	import Jahr from '$lib/components/energy/Jahr.svelte';
	import Energiefluss from '$lib/components/energy/Energiefluss.svelte';
	import Energiebilanz from '$lib/components/energy/Energiebilanz.svelte';

	let { data }: PageProps = $props();

	type Ansicht = 'monat' | 'jahr';
	const ansichten: { id: Ansicht; label: string }[] = [
		{ id: 'monat', label: 'Monat' },
		{ id: 'jahr', label: 'Jahr' }
	];

	let ansicht = $state<Ansicht>('monat');
</script>

<Viewport>
	<AppHeader title="Energie" />

	<!-- Drei flexible Zeilen: Zähler (0,5fr), Monat/Jahr umschaltbar (1fr), Stromfluss (1fr).
	     minmax(0,…) verhindert, dass Inhalt die Seite aufbläht.
	     Zwischen den Zeilen sitzt eine Trennlinie wie bei /geraete. -->
	<main
		class="seite relative isolate grid min-h-0 w-full flex-1 grid-rows-[minmax(0,0.5fr)_minmax(0,1fr)_minmax(0,1fr)] divide-y divide-ink-800 overflow-hidden px-4 pb-3"
	>
		<div class="flex min-h-0 items-center">
			<Zaehler zaehlerstand={data.zaehler.importActive} daten={data.zaehler} />
		</div>

		<!-- Monat und Jahr an derselben Stelle, Umschalter als Overlay oben rechts -->
		<div class="relative flex min-h-0 items-center">
			<div
				class="schalter absolute top-2 right-1 z-10 inline-flex h-7 items-center rounded-full p-0.5"
				role="tablist"
				aria-label="Zeitraum"
			>
				{#each ansichten as a (a.id)}
					<button
						type="button"
						role="tab"
						aria-selected={ansicht === a.id}
						onclick={() => (ansicht = a.id)}
						class="h-full cursor-pointer touch-manipulation rounded-full px-3 text-[10px] font-light tracking-[0.18em] uppercase transition-colors [-webkit-tap-highlight-color:transparent] {ansicht ===
						a.id
							? 'bg-white/10 text-cream-100 shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]'
							: 'text-cream-300/60'}"
					>
						{a.label}
					</button>
				{/each}
			</div>

			{#if ansicht === 'monat'}
				<Monat verbrauchProTag={data.verbrauchProTag} />
			{:else}
				<Jahr data={data.verbrauchJahr} />
			{/if}
		</div>

		<div class="flex min-h-0 items-center">
			<!-- <Energiefluss /> -->
			 <Energiebilanz />
		</div>
	</main>
</Viewport>

<style>
	/* unverändert */
	.seite::before,
	.seite::after {
		content: '';
		position: absolute;
		z-index: -1;
		pointer-events: none;
		-webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 12%, #000 88%, transparent 100%);
		mask-image: linear-gradient(to bottom, transparent 0%, #000 12%, #000 88%, transparent 100%);
	}

	.seite::before {
		inset: 0;
		background:
			radial-gradient(75% 24% at 10% 6%, rgb(var(--welle-orange) / 0.18), transparent 72%),
			radial-gradient(65% 26% at 96% 42%, rgb(var(--welle-teal) / 0.18), transparent 72%),
			radial-gradient(80% 26% at 6% 94%, rgb(var(--welle-blue) / 0.2), transparent 72%),
			radial-gradient(55% 20% at 92% 88%, rgb(var(--welle-teal) / 0.12), transparent 72%);
	}

	.seite::after {
		inset: -10% -25%;
		background:
			radial-gradient(34% 14% at 58% 28%, rgb(var(--welle-cyan) / 0.09), transparent 72%),
			radial-gradient(34% 14% at 32% 66%, rgb(var(--welle-amber) / 0.08), transparent 72%);
		animation: hg-drift 26s ease-in-out infinite alternate;
		will-change: transform;
	}

	@keyframes hg-drift {
		from {
			transform: translate3d(-8%, -3%, 0);
		}
		to {
			transform: translate3d(8%, 3%, 0);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.seite::after {
			animation: none;
		}
	}
</style>
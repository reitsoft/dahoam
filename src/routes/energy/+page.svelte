<!-- src/routes/energy/+page.svelte -->
<script lang="ts">
	import type { PageProps } from './$types';

	import Viewport from '$lib/components/Viewport.svelte';
	import AppHeader from '$lib/components/AppHeader.svelte';
	import Zaehler from '$lib/components/energy/Zaehler.svelte';
	import Monat from '$lib/components/energy/Monat.svelte';
	import Jahr from '$lib/components/energy/Jahr.svelte';
	import Energiebilanz from '$lib/components/energy/Energiebilanz.svelte';
	import ZeitraumKopf, { type Ansicht } from '$lib/components/energy/ZeitraumKopf.svelte';

	let { data }: PageProps = $props();

	type Ansicht = 'monat' | 'jahr';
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
		<div class="flex min-h-0 w-full flex-col justify-center gap-2">
	<ZeitraumKopf
		title={ansicht === 'monat' ? 'Aktueller Monat' : 'Jahresverbrauch'}
		bind:ansicht
	/>

	{#if ansicht === 'monat'}
		<Monat verbrauchProTag={data.verbrauchProTag} />
	{:else}
		<Jahr data={data.verbrauchJahr} />
	{/if}
</div>

		<div class="flex min-h-0 items-center">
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
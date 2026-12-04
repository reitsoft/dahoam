<!-- src/routes/start/+page.svelte -->
<!-- Ref: https://www.behance.net/gallery/145348115/Smart-Home?utm_source=Pinterest&utm_medium=organic -->
<script lang="ts">
	import type { PageProps } from './$types';

	import Viewport from '$lib/components/Viewport.svelte';
	import AppHeader from '$lib/components/AppHeader.svelte';

	import Verbrauch from '$lib/components/home/Verbrauch.svelte';
	import Waerme from '$lib/components/home/Waerme.svelte';
	import Tuer from '$lib/components/home/Tuer.svelte';

	let { data }: PageProps = $props();

	// Einträge des horizontalen Menüs (hier ergänzen oder umsortieren)
	const TABS = [
		{ id: 'haus', label: 'Haus' },
		{ id: 'bad', label: 'Bad' },
		{ id: 'keller', label: 'Keller' }
	] as const;

	type TabId = (typeof TABS)[number]['id'];

	let aktiv = $state<TabId>('haus');
</script>

<svelte:head>
	<title>Dahoam</title>
</svelte:head>

<Viewport>
	<!-- Kopfbereich: Titel + Tab-Menü -->
	<header class="shrink-0 px-4 pt-3">
		<AppHeader title="Dahoam is Dahoam" />

		<!-- Tab-Menü: zentriert, ohne Unterstrich, aktiver Eintrag hell -->
		<div
			role="tablist"
			aria-label="Bereiche"
			class="no-scrollbar mx-auto flex w-fit max-w-full items-center overflow-x-auto"
		>
			{#each TABS as tab (tab.id)}
				<button
					type="button"
					role="tab"
					id="tab-{tab.id}"
					aria-selected={aktiv === tab.id}
					aria-controls="panel-{tab.id}"
					onclick={() => (aktiv = tab.id)}
					class="min-h-12 min-w-12 shrink-0 cursor-pointer touch-manipulation px-6 py-3 text-lg leading-none font-medium transition-colors [-webkit-tap-highlight-color:transparent] {aktiv ===
					tab.id
						? 'text-cream-100'
						: 'text-cream-300/45 active:text-cream-100'}"
				>
					{tab.label}
				</button>
			{/each}
		</div>
	</header>

	<!-- Inhalt des aktiven Tabs -->
	<main class="no-scrollbar flex min-h-0 w-full flex-1 flex-col overflow-y-auto px-10 pt-2">
		{#if aktiv === 'haus'}
			<div
				role="tabpanel"
				id="panel-haus"
				aria-labelledby="tab-haus"
				class="flex flex-col items-center justify-center gap-5"
			>
				<!-- Gauge, Erzeugt und bezogen -->
				<Verbrauch strom={data.strom} />

				<!-- Wärme: Raumtemperatur und Warmwasser -->
				<Waerme initial={data.haus} />

				<!-- Haustür: Klingel und Türöffner -->
				<Tuer
					klingelAktivInitial={data.haustuer.klingelAktiv}
					mutedUntilInitial={data.haustuer.mutedUntil}
				/>
			</div>
		{:else if aktiv === 'bad'}
			<div role="tabpanel" id="panel-bad" aria-labelledby="tab-bad" class="flex flex-col gap-3">
				<h2 class="px-1 text-xs font-light tracking-[0.22em] text-cream-300 uppercase">Bad</h2>

				<div class="card-paper p-3">
					<p class="text-sm text-cream-300">Platzhalter: Temperatur und Feuchtigkeit</p>
				</div>
				<div class="card-paper p-3">
					<p class="text-sm text-cream-300">Platzhalter: Lüfter-Modus</p>
				</div>
			</div>
		{:else if aktiv === 'keller'}
			<div
				role="tabpanel"
				id="panel-keller"
				aria-labelledby="tab-keller"
				class="flex flex-col gap-3"
			>
				<h2 class="px-1 text-xs font-light tracking-[0.22em] text-cream-300 uppercase">Keller</h2>

				<div class="card-paper p-3">
					<p class="text-sm text-cream-300">Platzhalter: Temperatur und Feuchtigkeit</p>
				</div>
				<div class="card-paper p-3">
					<p class="text-sm text-cream-300">Platzhalter: Lüftungs-Bewertung (Taupunkt)</p>
				</div>
			</div>
		{/if}
	</main>
</Viewport>
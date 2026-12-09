<!-- $lib/components/DotNav.svelte -->
<!--
	Reiner Indikator: zeigt, auf welchem Tab man ist. Nicht bedienbar (pointer-events: none),
	deshalb gehen Gesten im linken Rand ungehindert an <main> durch.
	Muss in einem Elternelement mit `relative` stehen, das die Höhe des Tab-Inhalts hat.
	Der Platz kommt aus dem linken Rand der Panels (px-10 = 40 px), der Indikator liegt in den ersten 24 px.
-->
<script lang="ts">
	type Tab = { id: string; label: string };

	let { tabs, aktiv }: { tabs: readonly Tab[]; aktiv: string } = $props();

	let index = $derived(tabs.findIndex((t) => t.id === aktiv));
</script>

<div
	class="pointer-events-none absolute inset-y-0 left-0 z-30 flex w-6 items-center justify-center"
>
	<!-- Für Screenreader: Name des aktiven Tabs ansagen, die Punkte selbst sind reine Optik -->
	<span class="sr-only" aria-live="polite" aria-atomic="true">{tabs[index]?.label ?? ''}</span>

	<div aria-hidden="true" class="flex flex-col items-center gap-3">
		{#each tabs as tab, i (tab.id)}
			<span
				class="w-2 rounded-full transition-[height,background-color] duration-300 ease-out motion-reduce:transition-none {i ===
				index
					? 'h-6 bg-cream-100'
					: 'h-2 bg-cream-300/30'}"
			></span>
		{/each}
	</div>
</div>
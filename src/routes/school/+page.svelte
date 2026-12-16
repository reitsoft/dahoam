<!-- src/routes/school/+page.svelte -->
 
<script lang="ts">
	import Viewport from '$lib/components/Viewport.svelte';
	import AppHeader from '$lib/components/AppHeader.svelte';
	import CardStundenplan from '$lib/components/school/CardStundenplan.svelte';
	import CardTermine from '$lib/components/school/CardTermine.svelte';
</script>

<Viewport>
	<AppHeader title="Schule" />

	<div class="seite relative isolate flex min-h-0 flex-1 flex-col overflow-hidden">
		<!-- Statischer Hintergrund, keine Animation -->
		<div class="hg" aria-hidden="true"></div>

		<main
			class="relative grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] divide-y divide-ink-800 px-4 pb-3"
		>
			<CardStundenplan />
			<CardTermine />
		</main>
	</div>
</Viewport>

<style>
	.hg {
		position: absolute;
		inset: 0;
		z-index: -1;
		pointer-events: none;
		contain: strict;
		-webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 12%, #000 88%, transparent 100%);
		mask-image: linear-gradient(to bottom, transparent 0%, #000 12%, #000 88%, transparent 100%);
		background:
			radial-gradient(75% 24% at 10% 6%, rgb(var(--welle-orange) / 0.16), transparent 72%),
			radial-gradient(65% 26% at 96% 42%, rgb(var(--welle-teal) / 0.16), transparent 72%),
			radial-gradient(80% 26% at 6% 94%, rgb(var(--welle-blue) / 0.18), transparent 72%),
			radial-gradient(55% 20% at 92% 88%, rgb(var(--welle-teal) / 0.1), transparent 72%);
	}
</style>

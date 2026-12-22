<!-- src/lib/components/energy/ZeitraumKopf.svelte -->
<script lang="ts">
	import type { Snippet } from 'svelte';

	export type Ansicht = 'monat' | 'jahr';

	let {
		title,
		ansicht = $bindable<Ansicht>('monat'),
		right
	}: {
		title: string;
		ansicht?: Ansicht;
		right?: Snippet;
	} = $props();
</script>

<div class="flex shrink-0 items-center justify-between gap-3">
	<h2 class="min-w-0 truncate text-xs font-light tracking-[0.22em] text-cream-300 uppercase">
		{title}
	</h2>

	<div class="flex shrink-0 items-center gap-3">
		{#if right}
			{@render right()}
		{/if}

		<div
			role="group"
			aria-label="Zeitraum wechseln"
			class="track-inset relative grid h-8 w-36 touch-manipulation grid-cols-2 items-center p-0.5 text-[10px] font-medium tracking-[0.18em] uppercase"
		>
			<span
				aria-hidden="true"
				class="absolute inset-y-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-full bg-gray-700 transition-transform duration-200 motion-reduce:transition-none {ansicht ===
				'jahr'
					? 'translate-x-full'
					: ''}"
			></span>
			<button
				type="button"
				aria-pressed={ansicht === 'monat'}
				onclick={() => (ansicht = 'monat')}
				class="relative z-10 h-full cursor-pointer {ansicht === 'monat'
					? 'text-white'
					: 'text-cream-300/70'}"
			>
				Monat
			</button>
			<button
				type="button"
				aria-pressed={ansicht === 'jahr'}
				onclick={() => (ansicht = 'jahr')}
				class="relative z-10 h-full cursor-pointer {ansicht === 'jahr'
					? 'text-white'
					: 'text-cream-300/70'}"
			>
				Jahr
			</button>
		</div>
	</div>
</div>
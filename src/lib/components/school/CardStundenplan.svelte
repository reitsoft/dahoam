<!-- src/lib/components/school/CardStundenplan.svelte -->
<script lang="ts">
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Clock from '@lucide/svelte/icons/clock';
	import CalendarRange from '@lucide/svelte/icons/calendar-range';
	import TreePalm from '@lucide/svelte/icons/tree-palm';
	import { STUNDENPLAN, WOCHENTAGE, heutigerWochentag } from '$lib/config/stundenplan';
	import { FERIEN, BEWEGLICHE_TAGE_HINWEIS, BEWEGLICHE_TAGE } from '$lib/config/ferien';

	type Ansicht = 'tag' | 'woche' | 'ferien';
	let ansicht = $state<Ansicht>('tag');

	const heute = heutigerWochentag();

	function istAktuelleStunde(von: string, bis: string): boolean {
		const now = new Date();
		const [vh, vm] = von.split(':').map(Number);
		const [bh, bm] = bis.split(':').map(Number);
		const start = new Date(now);
		start.setHours(vh, vm, 0, 0);
		const ende = new Date(now);
		ende.setHours(bh, bm, 0, 0);
		return now >= start && now <= ende;
	}

	const heutigesLabel = WOCHENTAGE.find((w) => w.key === heute)?.label ?? 'Wochenende';

	const ANSICHTEN: { key: Ansicht; label: string; icon: typeof BookOpen }[] = [
		{ key: 'tag', label: 'Heute', icon: BookOpen },
		{ key: 'woche', label: 'Woche', icon: CalendarRange },
		{ key: 'ferien', label: 'Ferien', icon: TreePalm }
	];

	const titel = $derived(
		ansicht === 'tag' ? heutigesLabel : ansicht === 'woche' ? 'Woche' : 'Ferien'
	);
</script>

<section class="flex min-h-0 flex-col px-1 py-2">
	<!-- Kopfzeile -->
	<div class="flex shrink-0 items-center justify-between pb-2">
		<h2 class="text-xs font-light tracking-[0.22em] text-cream-300 uppercase">
			Stundenplan · {titel}
		</h2>

		<div class="pille flex items-center gap-0.5 rounded-full p-0.5">
			{#each ANSICHTEN as a (a.key)}
				<button
					type="button"
					onclick={() => (ansicht = a.key)}
					aria-label={a.label}
					aria-pressed={ansicht === a.key}
					class="flex h-6 w-8 cursor-pointer touch-manipulation items-center justify-center rounded-full transition-colors [-webkit-tap-highlight-color:transparent] {ansicht ===
					a.key
						? 'bg-teal-700/35 text-teal-500'
						: 'text-cream-300/60'}"
				>
					<a.icon class="h-4 w-4 stroke-2" />
				</button>
			{/each}
		</div>
	</div>

	<!-- Inhalt -->
	<div class="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto">
		{#if ansicht === 'tag'}
			{#if heute}
				<div class="flex flex-col gap-1">
					{#each STUNDENPLAN[heute] as stunde (stunde.nummer)}
						{@const aktiv = istAktuelleStunde(stunde.von, stunde.bis)}
						<div
							class="flex shrink-0 items-center gap-3 rounded-2xl px-2 py-1 {aktiv
								? 'bg-teal-700/15 shadow-[inset_0_0_0_1px_rgb(30_117_137)]'
								: ''}"
						>
							<div
								class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold {aktiv
									? 'bg-teal-700/35 text-teal-500'
									: 'tile-paper text-cream-300/65'}"
							>
								{stunde.nummer}
							</div>
							<div class="flex w-12 shrink-0 flex-col tabular-nums">
								<span class="text-xs font-semibold text-cream-100">{stunde.von}</span>
								<span class="text-[10px] text-cream-300/60">{stunde.bis}</span>
							</div>
							<div class="flex min-w-0 flex-1 flex-col">
								<span class="truncate text-sm font-semibold text-cream-100">{stunde.fach}</span>
								{#if stunde.raum || stunde.lehrer}
									<span class="truncate text-[12px] text-cream-300/65">
										{stunde.raum}{stunde.raum && stunde.lehrer ? ' · ' : ''}{stunde.lehrer}
									</span>
								{/if}
							</div>
							{#if aktiv}
								<Clock class="h-4 w-4 shrink-0 text-teal-500" />
							{/if}
						</div>
					{/each}
				</div>
			{:else}
				<div class="py-6 text-center text-sm text-cream-300/60">Heute kein Unterricht 🎉</div>
			{/if}
		{:else if ansicht === 'woche'}
			<div class="flex flex-col gap-3">
				{#each WOCHENTAGE as tag (tag.key)}
					<div>
						<div
							class="mb-1 px-1 text-[11px] font-light tracking-[0.18em] uppercase {tag.key === heute
								? 'text-teal-500'
								: 'text-cream-300/70'}"
						>
							{tag.label}
						</div>
						<div class="flex flex-col divide-y divide-ink-800/70">
							{#each STUNDENPLAN[tag.key] as stunde (stunde.nummer)}
								<div class="flex items-center gap-2 px-1 py-1.5">
									<span class="w-4 shrink-0 text-[10px] font-bold text-cream-300/55">
										{stunde.nummer}
									</span>
									<span class="w-9 shrink-0 text-[10px] text-cream-300/60 tabular-nums">
										{stunde.von}
									</span>
									<span class="flex-1 truncate text-xs text-cream-100">{stunde.fach}</span>
									{#if stunde.raum}
										<span class="shrink-0 text-[10px] text-cream-300/60">{stunde.raum}</span>
									{/if}
								</div>
							{/each}
						</div>
					</div>
				{/each}
			</div>
		{:else}
			<div class="flex flex-col divide-y divide-ink-800/70">
				{#each FERIEN as f (f.name)}
					<div class="flex items-center gap-3 px-1 py-2">
						<span class="w-28 shrink-0 text-xs font-semibold text-cream-100">{f.name}</span>
						<span class="flex-1 text-right text-xs text-cream-300/75">{f.zeitraum}</span>
					</div>
				{/each}
			</div>

			<div class="px-1 pt-3">
				<p class="text-center text-[12px] leading-snug text-cream-300/75">
					{BEWEGLICHE_TAGE_HINWEIS}
				</p>
				<p class="mt-1 text-center text-[11px] font-semibold text-cream-100/85">
					{BEWEGLICHE_TAGE.join(', ')}
				</p>
			</div>
		{/if}
	</div>
</section>

<style>
	/* Pille wie bei den Geräten */
	.pille {
		background-image: linear-gradient(145deg, #2d2e34 0%, #212227 100%);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.08),
			inset 0 0 0 1px rgb(255 255 255 / 0.03),
			0 2px 4px rgb(var(--shadow-rgb) / 0.5),
			0 6px 12px rgb(var(--shadow-rgb) / 0.4);
	}
</style>
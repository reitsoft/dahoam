<!-- src/lib/components/school/CardTermine.svelte -->
<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import TrashIcon from '@lucide/svelte/icons/trash';
	import X from '@lucide/svelte/icons/x';
	import { createTermineStore } from '$lib/stores/termine.svelte';

	const store = createTermineStore();

	let formularOffen = $state(false);
	let neuDatum = $state('');
	let neuUhrzeit = $state('');
	let neuTitel = $state('');
	let neuNotizen = $state('');
	let speichernFehler = $state<string | null>(null);
	let speichernLaeuft = $state(false);

	function formularZuruecksetzen() {
		neuDatum = '';
		neuUhrzeit = '';
		neuTitel = '';
		neuNotizen = '';
		speichernFehler = null;
	}

	async function terminHinzufuegen() {
		if (!neuDatum || !neuUhrzeit || !neuTitel.trim()) {
			speichernFehler = 'Datum, Uhrzeit und Titel sind erforderlich';
			return;
		}
		speichernLaeuft = true;
		speichernFehler = null;
		try {
			await store.add({
				datum: neuDatum,
				uhrzeit: neuUhrzeit,
				titel: neuTitel.trim(),
				notizen: neuNotizen.trim() || undefined
			});
			formularZuruecksetzen();
			formularOffen = false;
		} catch (err) {
			speichernFehler = err instanceof Error ? err.message : 'Fehler beim Speichern';
		} finally {
			speichernLaeuft = false;
		}
	}

	function istVergangen(datum: string, uhrzeit: string) {
		const [h, m] = uhrzeit.split(':').map(Number);
		const zeitpunkt = new Date(datum);
		zeitpunkt.setHours(h, m, 0, 0);
		return zeitpunkt < new Date();
	}

	const feld =
		'tile-paper rounded-xl px-3 py-2 text-xs text-cream-100 placeholder-cream-300/45 outline-none focus:ring-1 focus:ring-teal-500';
</script>

<section class="flex min-h-0 flex-col px-1 py-2">
	<!-- Kopfzeile -->
	<div class="flex shrink-0 items-center justify-between pb-2">
		<h2 class="text-xs font-light tracking-[0.22em] text-cream-300 uppercase">Termine</h2>

		<button
			type="button"
			onclick={() => {
				formularOffen = !formularOffen;
				if (!formularOffen) formularZuruecksetzen();
			}}
			class="pille flex h-7 cursor-pointer touch-manipulation items-center gap-1 rounded-full px-3 text-xs text-cream-300 transition-transform [-webkit-tap-highlight-color:transparent] active:scale-95"
		>
			{#if formularOffen}
				<X class="h-4 w-4 stroke-2" />
				Abbrechen
			{:else}
				<Plus class="h-4 w-4 stroke-2" />
				Neu
			{/if}
		</button>
	</div>

	<!-- Formular -->
	{#if formularOffen}
		<div class="mb-2 flex shrink-0 flex-col gap-2">
			<div class="flex gap-2">
				<input type="date" bind:value={neuDatum} class="{feld} flex-1" />
				<input type="time" bind:value={neuUhrzeit} class="{feld} w-24" />
			</div>
			<input type="text" placeholder="Titel" bind:value={neuTitel} class={feld} />
			<textarea
				placeholder="Notizen (optional)"
				bind:value={neuNotizen}
				rows="2"
				class="{feld} resize-none"
			></textarea>

			{#if speichernFehler}
				<p class="text-[11px] text-orange-500">{speichernFehler}</p>
			{/if}

			<button
				type="button"
				onclick={terminHinzufuegen}
				disabled={speichernLaeuft}
				class="rounded-xl bg-teal-700/35 py-2 text-xs font-semibold text-teal-500 shadow-[inset_0_0_0_1px_rgb(30_117_137)] transition-colors disabled:opacity-50"
			>
				{speichernLaeuft ? 'Speichert …' : 'Termin speichern'}
			</button>
		</div>
	{/if}

	<!-- Terminliste -->
	<div class="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto">
		{#if store.loading}
			<div class="py-6 text-center text-xs text-cream-300/60">Lädt …</div>
		{:else if store.error}
			<p class="py-6 text-center text-xs text-orange-500">{store.error}</p>
		{:else if store.termine.length === 0}
			<div class="py-6 text-center text-sm text-cream-300/60">Keine Termine vorhanden</div>
		{:else}
			<div class="flex flex-col divide-y divide-ink-800/70">
				{#each store.termine as termin (termin.id)}
					{@const vergangen = istVergangen(termin.datum, termin.uhrzeit)}
					<div class="flex items-center gap-3 px-1 py-2 {vergangen ? 'opacity-45' : ''}">
						<!-- Datum -->
						<div class="flex w-12 shrink-0 flex-col items-center">
							<span class="text-[10px] font-semibold tracking-wide text-cream-300/60 uppercase">
								{new Date(termin.datum).toLocaleDateString('de-DE', { month: 'short' })}
							</span>
							<span class="text-xl leading-none font-bold text-cream-100 tabular-nums">
								{new Date(termin.datum).getDate()}
							</span>
							<span class="text-xs text-cream-300/65 tabular-nums">{termin.uhrzeit}</span>
						</div>

						<!-- Inhalt -->
						<div class="min-w-0 flex-1">
							<div class="truncate text-base font-semibold text-cream-100">{termin.titel}</div>
							{#if termin.notizen}
								<div class="mt-0.5 truncate text-sm text-cream-300/65">{termin.notizen}</div>
							{/if}
						</div>

						<button
							type="button"
							onclick={() => store.remove(termin.id)}
							class="shrink-0 rounded-full p-1.5 text-cream-300/50 transition-colors [-webkit-tap-highlight-color:transparent] active:text-orange-500"
							aria-label="Termin löschen"
						>
							<TrashIcon class="h-4.5 w-4.5" />
						</button>
					</div>
				{/each}
			</div>
		{/if}
	</div>
</section>

<style>
	.pille {
		background-image: linear-gradient(145deg, #2d2e34 0%, #212227 100%);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.08),
			inset 0 0 0 1px rgb(255 255 255 / 0.03),
			0 2px 4px rgb(var(--shadow-rgb) / 0.5),
			0 6px 12px rgb(var(--shadow-rgb) / 0.4);
	}
</style>
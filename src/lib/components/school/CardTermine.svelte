<!-- src/lib/components/home/CardTermine.svelte -->
<script lang="ts">
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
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
</script>

<div class="card-paper flex min-h-0 flex-1 flex-col overflow-hidden border border-ink-800">
	<!-- Header -->
	<div class="flex shrink-0 items-center justify-between px-5 pt-5 pb-1">
		<div class="flex items-center gap-2">
			<CalendarClock class="h-3.5 w-3.5 text-cream-300/70" />
			<span class="text-base font-semibold text-cream-100/85">Termine</span>
		</div>
		<button
			type="button"
			onclick={() => {
				formularOffen = !formularOffen;
				if (!formularOffen) formularZuruecksetzen();
			}}
			class="tile-paper flex items-center gap-1 rounded-full border border-ink-800 px-2.5 py-1.5 text-xs font-medium text-cream-300/75 transition-colors hover:border-ink-700 hover:text-cream-100"
		>
			{#if formularOffen}
				<X class="h-4 w-4" />
				Abbrechen
			{:else}
				<Plus class="h-4 w-4" />
				Neu
			{/if}
		</button>
	</div>

	<!-- Formular -->
	{#if formularOffen}
		<div class="tile-paper mx-3 mt-2 flex shrink-0 flex-col gap-2 border border-ink-800 p-3">
			<div class="flex gap-2">
				<input
					type="date"
					bind:value={neuDatum}
					class="flex-1 rounded-xl border border-ink-700 bg-ink-800 px-2.5 py-1.5 text-xs text-cream-100 outline-none focus:border-teal-500"
				/>
				<input
					type="time"
					bind:value={neuUhrzeit}
					class="w-24 rounded-xl border border-ink-700 bg-ink-800 px-2.5 py-1.5 text-xs text-cream-100 outline-none focus:border-teal-500"
				/>
			</div>
			<input
				type="text"
				placeholder="Titel"
				bind:value={neuTitel}
				class="rounded-xl border border-ink-700 bg-ink-800 px-2.5 py-1.5 text-xs text-cream-100 placeholder-cream-300/45 outline-none focus:border-teal-500"
			/>
			<textarea
				placeholder="Notizen (optional)"
				bind:value={neuNotizen}
				rows="2"
				class="resize-none rounded-xl border border-ink-700 bg-ink-800 px-2.5 py-1.5 text-xs text-cream-100 placeholder-cream-300/45 outline-none focus:border-teal-500"
			></textarea>

			{#if speichernFehler}
				<p class="text-[11px] text-orange-500">{speichernFehler}</p>
			{/if}

			<button
				type="button"
				onclick={terminHinzufuegen}
				disabled={speichernLaeuft}
				class="mt-1 rounded-xl border border-teal-700 bg-teal-700/35 py-1.5 text-xs font-semibold text-teal-500 transition-colors hover:bg-teal-700/50 disabled:opacity-50"
			>
				{speichernLaeuft ? 'Speichert...' : 'Termin speichern'}
			</button>
		</div>
	{/if}

	<!-- Terminliste -->
	<div class="flex flex-1 flex-col gap-2 overflow-y-auto px-3 py-3">
		{#if store.loading}
			<div class="flex flex-1 items-center justify-center">
				<div
					class="h-5 w-5 animate-spin rounded-full border-2 border-teal-500 border-t-transparent"
				></div>
			</div>
		{:else if store.error}
			<p class="text-center text-xs text-orange-500">{store.error}</p>
		{:else if store.termine.length === 0}
			<div class="flex flex-1 items-center justify-center text-center text-sm text-cream-300/60">
				Keine Termine vorhanden
			</div>
		{:else}
			{#each store.termine as termin (termin.id)}
				{@const vergangen = istVergangen(termin.datum, termin.uhrzeit)}
				<div
					class="tile-paper flex items-center gap-2 px-3 py-2 {vergangen ? 'opacity-45' : ''}"
				>
					<!-- Datum: Monat, Tag, Uhrzeit – zentriert -->
					<div class="flex w-12 shrink-0 flex-col items-center">
						<span
							class="w-full text-center text-[10px] font-semibold tracking-wide text-cream-300/60 uppercase"
						>
							{new Date(termin.datum).toLocaleDateString('de-DE', { month: 'short' })}
						</span>
						<span class="w-full text-center text-xl leading-none font-bold text-cream-100">
							{new Date(termin.datum).getDate()}
						</span>
						<div class="w-full text-center text-xs text-cream-300/65">
							{termin.uhrzeit}
						</div>
					</div>

					<!-- Inhalt: Titel, dann Notizen -->
					<div class="min-w-0 flex-1">
						<div class="truncate text-base font-semibold text-cream-100">
							{termin.titel}
						</div>
						{#if termin.notizen}
							<div class="mt-0.5 truncate text-sm text-cream-300/65">{termin.notizen}</div>
						{/if}
					</div>

					<button
						type="button"
						onclick={() => store.remove(termin.id)}
						class="shrink-0 rounded-full p-1.5 text-cream-300/50 transition-colors hover:bg-orange-500/15 hover:text-orange-500"
						aria-label="Termin löschen"
					>
						<TrashIcon class="h-4.5 w-4.5" />
					</button>
				</div>
			{/each}
		{/if}
	</div>
</div>
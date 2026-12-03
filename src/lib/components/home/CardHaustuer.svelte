<!-- CardHaustuer -->
<script lang="ts">
	import { untrack } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import ChevronsRight from '@lucide/svelte/icons/chevrons-right';
	import Bell from '@lucide/svelte/icons/bell';
	import BellOff from '@lucide/svelte/icons/bell-off';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import X from '@lucide/svelte/icons/x';
	import { startAuthentication } from '@simplewebauthn/browser';

	// Zustand für den Klingel-Switch (true = Klingel an, false = Klingel deaktiviert)
	let {
		klingelAktivInitial,
		mutedUntilInitial
	}: { klingelAktivInitial: boolean; mutedUntilInitial: number | null } = $props();

	let klingelAktiv = $state(untrack(() => klingelAktivInitial));
	let mutedUntil = $state<number | null>(untrack(() => mutedUntilInitial));
	let klingelBusy = $state(false);
	let klingelFehler = $state('');

	let mutedBisText = $derived(
		mutedUntil
			? new Date(mutedUntil).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
			: ''
	);

	// Türöffner (Slide to Unlock)
	const TUER_KNOB_GROESSE = 48;
	const TUER_TRACK_PADDING = 6;

	let tuerEntriegelt = $state(false);
	let tuerFehler = $state('');
	let tuerTrackBreite = $state(0);
	let tuerDragX = $state(0);
	let tuerDragging = $state(false);
	let tuerPointerStartX = 0;
	let tuerDragStartX = 0;

	let tuerMaxDrag = $derived(
		Math.max(tuerTrackBreite - TUER_KNOB_GROESSE - TUER_TRACK_PADDING * 2, 0)
	);
	let tuerFortschritt = $derived(tuerMaxDrag > 0 ? tuerDragX / tuerMaxDrag : 0);

	// Fehler-Popup
	let fehlerOffen = $state(false);

	// Alle aktuellen Fehlermeldungen mit Quelle
	const fehlerListe = $derived.by(() => {
		const liste: { quelle: string; text: string }[] = [];
		if (tuerFehler) liste.push({ quelle: 'Türöffner', text: tuerFehler });
		if (klingelFehler) liste.push({ quelle: 'Klingel', text: klingelFehler });
		return liste;
	});

	// Popup schließen, sobald keine Fehler mehr vorliegen (z. B. nach erfolgreichem Versuch)
	$effect(() => {
		if (fehlerListe.length === 0) fehlerOffen = false;
	});

	function fehlerLoeschen() {
		tuerFehler = '';
		klingelFehler = '';
		fehlerOffen = false;
	}

	function onTuerPointerDown(e: PointerEvent) {
		if (tuerEntriegelt) return;
		tuerDragging = true;
		tuerPointerStartX = e.clientX;
		tuerDragStartX = tuerDragX;
		(e.target as HTMLElement).setPointerCapture(e.pointerId);
	}

	function onTuerPointerMove(e: PointerEvent) {
		if (!tuerDragging) return;
		const delta = e.clientX - tuerPointerStartX;
		tuerDragX = Math.min(Math.max(tuerDragStartX + delta, 0), tuerMaxDrag);
	}

	async function onTuerPointerUp() {
		if (!tuerDragging) return;
		tuerDragging = false;

		const schwellenwert = tuerMaxDrag * 0.85; // Zu 85% nach rechts geschoben?

		if (tuerDragX >= schwellenwert) {
			const ok = await entriegeln();
			if (ok) {
				tuerDragX = tuerMaxDrag;
				tuerEntriegelt = true;
				setTimeout(() => {
					tuerEntriegelt = false;
					tuerDragX = 0;
				}, 3000);
			} else {
				tuerDragX = 0;
			}
		}
	}

	async function entriegeln(): Promise<boolean> {
		tuerFehler = '';
		try {
			const ch = await fetch('/api/door/challenge', { method: 'POST' });
			if (!ch.ok) {
				tuerFehler = `Challenge: HTTP ${ch.status}`;
				return false;
			}

			let assertion;
			try {
				assertion = await startAuthentication({ optionsJSON: await ch.json() });
			} catch (e) {
				tuerFehler = `Passkey: ${(e as Error).name} – ${(e as Error).message}`;
				return false;
			}

			const res = await fetch('/api/door/open', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(assertion)
			});
			if (!res.ok) {
				tuerFehler = `Öffnen: HTTP ${res.status}`;
				return false;
			}
			return true;
		} catch (e) {
			tuerFehler = `Netzwerk: ${(e as Error).message}`;
			return false;
		}
	}

	// Funktion zum Umschalten der Klingel (sendet optional direkt MQTT State)
	async function toggleKlingel() {
		if (klingelBusy) return;
		klingelBusy = true;
		klingelFehler = '';
		try {
			const res = await fetch('/api/door/klingel', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ aktiv: !klingelAktiv })
			});
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			const d = await res.json();
			klingelAktiv = d.klingelAktiv;
			mutedUntil = d.mutedUntil;
		} catch {
			klingelFehler = 'Klingel konnte nicht umgeschaltet werden.';
		} finally {
			klingelBusy = false;
		}
	}

	// Zustand vom Server holen (z. B. nach Ablauf oder Umschalten von einem anderen Gerät)
	async function syncKlingel() {
		if (klingelBusy) return;
		try {
			const res = await fetch('/api/door/klingel', { cache: 'no-store' });
			if (!res.ok) return;
			const d = await res.json();
			klingelAktiv = d.klingelAktiv;
			mutedUntil = d.mutedUntil;
		} catch {
			// offline: alten Zustand behalten
		}
	}

	// Alle 30 s und beim Zurückkehren in die App abgleichen
	$effect(() => {
		const id = setInterval(() => {
			if (!document.hidden) syncKlingel();
		}, 30_000);
		const onVisible = () => {
			if (!document.hidden) syncKlingel();
		};
		document.addEventListener('visibilitychange', onVisible);
		return () => {
			clearInterval(id);
			document.removeEventListener('visibilitychange', onVisible);
		};
	});

	// Genau zum Ablaufzeitpunkt nachsehen, ob die Klingel wieder aktiv ist
	$effect(() => {
		if (klingelAktiv || mutedUntil === null) return;
		const rest = Math.max(mutedUntil - Date.now(), 0);
		const id = setTimeout(syncKlingel, rest + 500);
		return () => clearTimeout(id);
	});
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (fehlerOffen = false)} />

<!-- Haustür Card -->
<div class="card-paper flex h-full flex-col justify-center gap-3 p-3">
	<!-- Kopfzeile: Titel, Klingel-Badge (mittig) und Status-Badge -->
	<div class="grid grid-cols-[1fr_auto_1fr] items-center px-1">
		<span class="pl-1 text-xs font-bold tracking-wide text-cream-100/50 uppercase">Haustür</span>

		<!-- Klingel-Badge: bei stumm geschalteter Klingel mit orangener Outline -->
		<button
			type="button"
			onclick={toggleKlingel}
			disabled={klingelBusy}
			class="flex h-6 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[11px] font-bold tracking-wide whitespace-nowrap uppercase ring-inset transition-[opacity,background-color,box-shadow] active:opacity-70 disabled:opacity-50 {klingelAktiv
				? 'bg-teal-500/15 text-teal-500'
				: 'bg-orange-500/15 text-orange-500 ring-1 ring-orange-500'}"
			title={klingelAktiv
				? 'Klingel ist aktiv (Klick: für 8 Stunden stummschalten)'
				: `Klingel ist stumm bis ${mutedBisText} (Klick: wieder aktivieren)`}
		>
			{#if klingelAktiv}
				<Bell class="h-4 w-4 shrink-0 stroke-2" />
				Klingel ist an
			{:else}
				<BellOff class="h-4 w-4 shrink-0 stroke-2" />
				Aus bis {mutedBisText}
			{/if}
		</button>

		<!-- Status-Icon: OK oder Warnung (Tipp auf die Warnung öffnet das Fehler-Popup) -->
		{#if fehlerListe.length === 0}
			<div
				role="status"
				aria-label="Status OK"
				class="flex h-7 w-7 items-center justify-center justify-self-end rounded-full bg-teal-500/15 text-teal-500"
			>
				<Check class="h-4 w-4 stroke-3" />
			</div>
		{:else}
			<button
				type="button"
				onclick={() => (fehlerOffen = true)}
				aria-haspopup="dialog"
				aria-expanded={fehlerOffen}
				aria-label="Fehlermeldungen anzeigen"
				class="flex h-7 w-7 items-center justify-center justify-self-end rounded-full bg-orange-500/15 text-orange-500 transition-opacity active:opacity-70"
			>
				<TriangleAlert class="h-4 w-4 stroke-2" />
			</button>
		{/if}
	</div>

	<!-- Slider (Slide to Unlock) -->
	<div
		bind:clientWidth={tuerTrackBreite}
		class="tile-paper relative flex h-15 w-full items-center overflow-hidden rounded-full border border-ink-800 p-1.5"
	>
		<div
			class="pointer-events-none absolute inset-y-1.5 left-1.5 rounded-full bg-teal-700/25"
			style="width: {tuerDragX + TUER_KNOB_GROESSE}px; transition: {tuerDragging
				? 'none'
				: 'width 200ms ease-out'};"
		></div>

		<div class="pointer-events-none absolute inset-0 flex items-center justify-center">
			<span
				class="text-xs font-bold tracking-wide uppercase {tuerEntriegelt
					? 'text-teal-500'
					: 'text-cream-300/60'}"
				style="opacity: {tuerEntriegelt ? 1 : Math.max(1 - tuerFortschritt * 1.6, 0)};"
			>
				{tuerEntriegelt ? 'Tür entriegelt' : 'Schieben zum Entriegeln'}
			</span>
		</div>

		<button
			type="button"
			aria-label={tuerEntriegelt ? 'Tür ist entriegelt' : 'Zum Entriegeln nach rechts schieben'}
			onpointerdown={onTuerPointerDown}
			onpointermove={onTuerPointerMove}
			onpointerup={onTuerPointerUp}
			onpointercancel={onTuerPointerUp}
			class="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-colors {tuerEntriegelt
				? 'bg-teal-500'
				: 'bg-ink-800 hover:bg-ink-700'}"
			style="touch-action: none; transform: translateX({tuerDragX}px); transition: {tuerDragging
				? 'none'
				: 'transform 200ms ease-out'};"
		>
			{#if tuerEntriegelt}
				<Check class="h-6 w-6 stroke-3 text-ink-950" />
			{:else}
				<ChevronsRight class="h-6 w-6 stroke-3 text-cream-100/70" />
			{/if}
		</button>
	</div>
</div>

<!-- Fehler-Popup -->
{#if fehlerOffen && fehlerListe.length > 0}
	<div class="fixed inset-0 z-50 flex items-center justify-center p-6">
		<!-- Hintergrund: Tipp schließt -->
		<button
			type="button"
			class="absolute inset-0 bg-ink-950/70"
			aria-label="Schließen"
			onclick={() => (fehlerOffen = false)}
		></button>

		<div
			role="dialog"
			aria-modal="true"
			aria-label="Fehlermeldungen"
			class="card-raised relative flex w-full max-w-sm flex-col gap-3 p-4"
		>
			<div class="flex items-center justify-between">
				<div class="flex items-center gap-2 text-orange-500">
					<TriangleAlert class="h-4 w-4 stroke-2" />
					<span class="text-xs font-bold tracking-wide uppercase">Fehler</span>
				</div>
				<button
					type="button"
					onclick={() => (fehlerOffen = false)}
					aria-label="Schließen"
					class="text-cream-300/70 active:opacity-70"
				>
					<X class="h-5 w-5" />
				</button>
			</div>

			<ul class="flex flex-col gap-2">
				{#each fehlerListe as f (f.quelle)}
					<li class="tile-paper px-3 py-2">
						<span
							class="block text-[10px] font-semibold tracking-wider text-cream-300/60 uppercase"
						>
							{f.quelle}
						</span>
						<span class="text-sm break-words text-cream-100">{f.text}</span>
					</li>
				{/each}
			</ul>

			<button
				type="button"
				onclick={fehlerLoeschen}
				class="btn-round w-full rounded-2xl! py-2 text-xs font-medium active:scale-95"
			>
				Meldungen löschen
			</button>
		</div>
	</div>
{/if}
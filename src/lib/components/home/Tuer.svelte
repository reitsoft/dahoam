<!-- $lib/components/home/Tuer.svelte -->
<script lang="ts">
	import { untrack } from 'svelte';
	import Bell from '@lucide/svelte/icons/bell';
	import BellOff from '@lucide/svelte/icons/bell-off';
	import Check from '@lucide/svelte/icons/check';
	import ChevronsRight from '@lucide/svelte/icons/chevrons-right';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import X from '@lucide/svelte/icons/x';
	import { startAuthentication } from '@simplewebauthn/browser';

	// Startzustand vom Server (true = Klingel an, false = Klingel stumm)
	let {
		klingelAktivInitial,
		mutedUntilInitial
	}: { klingelAktivInitial: boolean; mutedUntilInitial: number | null } = $props();

	// ---------------------------------------------------------------------
	// Klingel
	// ---------------------------------------------------------------------
	let klingelAktiv = $state(untrack(() => klingelAktivInitial));
	let mutedUntil = $state<number | null>(untrack(() => mutedUntilInitial));
	let klingelBusy = $state(false);
	let klingelFehler = $state('');

	const mutedBisText = $derived(
		mutedUntil
			? new Date(mutedUntil).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
			: ''
	);

	// Klingel umschalten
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

	// ---------------------------------------------------------------------
	// Türöffner (Slide to Unlock)
	// ---------------------------------------------------------------------
	const TUER_KNOB_GROESSE = 48;
	const TUER_TRACK_PADDING = 6;

	let tuerEntriegelt = $state(false);
	let tuerFehler = $state('');
	let tuerTrackBreite = $state(0);
	let tuerDragX = $state(0);
	let tuerDragging = $state(false);
	let tuerPointerStartX = 0;
	let tuerDragStartX = 0;

	const tuerMaxDrag = $derived(
		Math.max(tuerTrackBreite - TUER_KNOB_GROESSE - TUER_TRACK_PADDING * 2, 0)
	);
	const tuerFortschritt = $derived(tuerMaxDrag > 0 ? tuerDragX / tuerMaxDrag : 0);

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

		const schwellenwert = tuerMaxDrag * 0.85; // zu 85 % nach rechts geschoben?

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
		} else {
			tuerDragX = 0;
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

	// ---------------------------------------------------------------------
	// Fehler-Popup
	// ---------------------------------------------------------------------
	let fehlerOffen = $state(false);

	// Alle aktuellen Fehlermeldungen mit Quelle
	const fehlerListe = $derived.by(() => {
		const liste: { quelle: string; text: string }[] = [];
		if (tuerFehler) liste.push({ quelle: 'Türöffner', text: tuerFehler });
		if (klingelFehler) liste.push({ quelle: 'Klingel', text: klingelFehler });
		return liste;
	});

	// Popup schließen, sobald keine Fehler mehr vorliegen
	$effect(() => {
		if (fehlerListe.length === 0) fehlerOffen = false;
	});

	function fehlerLoeschen() {
		tuerFehler = '';
		klingelFehler = '';
		fehlerOffen = false;
	}
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (fehlerOffen = false)} />

<!-- Haustür: Klingel und Türöffner -->
<div class="flex w-full flex-col gap-3 pt-4 pb-2">
	<div class="grid grid-cols-[1fr_auto_1fr] items-center px-1">
	<h2 class="col-start-1 row-start-1 text-xs font-light tracking-[0.22em] text-cream-300 uppercase">
		Haustür
	</h2>

	<!-- Status-Icon: nur bei Fehlern sichtbar, mittig (Tipp öffnet das Fehler-Popup) -->
	{#if fehlerListe.length > 0}
		<button
			type="button"
			onclick={() => (fehlerOffen = true)}
			aria-haspopup="dialog"
			aria-expanded={fehlerOffen}
			aria-label="Fehlermeldungen anzeigen"
			class="pille pille-stumm col-start-2 row-start-1 flex h-7 w-7 items-center justify-center justify-self-center rounded-full transition-opacity active:opacity-70"
		>
			<TriangleAlert
				class="h-3.5 w-3.5 stroke-2 text-orange-500 drop-shadow-[0_0_4px_rgb(226_103_47/0.7)]"
			/>
		</button>
	{/if}

	<!-- Klingel-Badge: dunkle Pille wie die übrigen erhabenen Flächen, der Zustand zeigt sich
	     am Icon (Teal = an, Orange = stumm); bei stumm zusätzlich mit feiner orangener Kante -->
	<button
		type="button"
		onclick={toggleKlingel}
		disabled={klingelBusy}
		class="col-start-3 row-start-1 flex h-8 cursor-pointer items-center gap-2 justify-self-end rounded-full pr-3.5 pl-3 text-[11px] font-medium tracking-wide whitespace-nowrap text-cream-100/80 uppercase transition-[transform,opacity] active:scale-95 disabled:opacity-50"
		style="
			background-image: linear-gradient(145deg, #2a2e34 0%, #212227 100%);
			box-shadow:
				inset 0 1px 0 rgb(255 255 255 / 0.08),
				inset 0 0 0 1px {klingelAktiv ? 'rgb(255 255 255 / 0.03)' : 'rgb(226 103 47 / 0.5)'},
				0 2px 4px rgb(var(--shadow-rgb) / 0.5),
				0 6px 12px rgb(var(--shadow-rgb) / 0.4);
		"
		title={klingelAktiv
			? 'Klingel ist aktiv (Klick: für 8 Stunden stummschalten)'
			: `Klingel ist stumm bis ${mutedBisText} (Klick: wieder aktivieren)`}
	>
		{#if klingelAktiv}
			<Bell class="h-3.5 w-3.5 shrink-0 stroke-[1.75]" />
			aktiv
		{:else}
			<BellOff class="h-3.5 w-3.5 shrink-0 stroke-[1.75] text-orange-500" />
			Aus bis {mutedBisText}
		{/if}
	</button>
</div>

	<!-- Schieber im Glas-Effekt; die Bühne dahinter liefert Farbe für den Weichzeichner -->
	<div class="buehne relative isolate pt-4">
		<div
			bind:clientWidth={tuerTrackBreite}
			class="glas relative flex h-15 w-full items-center overflow-hidden rounded-full p-1.5"
		>
			<div
				class="pointer-events-none absolute inset-y-1.5 left-1.5 rounded-full bg-teal-500/25"
				style="width: {tuerDragX + TUER_KNOB_GROESSE}px; transition: {tuerDragging
					? 'none'
					: 'width 200ms ease-out'};"
			></div>

			<div class="pointer-events-none absolute inset-0 flex items-center justify-center">
				<span
					class="text-xs font-bold tracking-wide uppercase {tuerEntriegelt
						? 'text-teal-500'
						: 'text-cream-100/70'}"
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
					: 'tuer-knopf'}"
				style="touch-action: none; transform: translateX({tuerDragX}px); transition: {tuerDragging
					? 'none'
					: 'transform 200ms ease-out'};"
			>
				{#if tuerEntriegelt}
					<Check class="h-6 w-6 stroke-3 text-ink-950" />
				{:else}
					<ChevronsRight class="h-6 w-6 stroke-3 text-cream-100/80" />
				{/if}
			</button>
		</div>
	</div>
</div>

<!-- Fehler-Popup (Türöffner und Klingel) -->
{#if fehlerOffen && fehlerListe.length > 0}
	<div class="fixed inset-0 z-50 flex items-center justify-center p-6">
		<!-- Hintergrund: abgedunkelt und leicht verwischt, Tipp schließt -->
		<button
			type="button"
			class="absolute inset-0 bg-ink-950/70 backdrop-blur-sm"
			aria-label="Schließen"
			onclick={() => (fehlerOffen = false)}
		></button>

		<!-- Karte: erhabene dunkle Fläche wie Gauge-Mitte und Knöpfe, Lichtkante oben links -->
		<div
			role="dialog"
			aria-modal="true"
			aria-label="Fehlermeldungen"
			class="relative flex w-full max-w-sm flex-col gap-4 rounded-3xl p-5"
			style="
				background-image: linear-gradient(145deg, #2d2e34 0%, #212227 100%);
				box-shadow:
					inset 0 1px 0 rgb(255 255 255 / 0.1),
					inset 0 0 0 1px rgb(255 255 255 / 0.04),
					0 6px 12px rgb(var(--shadow-rgb) / 0.5),
					0 24px 48px rgb(var(--shadow-rgb) / 0.6);
			"
		>
			<div class="flex items-center justify-between">
				<div class="flex items-center gap-3">
					<!-- Warn-Icon als kleine erhabene Pille mit orangener Kante -->
					<div
						class="flex h-8 w-8 items-center justify-center rounded-full"
						style="
							background-image: linear-gradient(145deg, #2d2e34 0%, #212227 100%);
							box-shadow:
								inset 0 1px 0 rgb(255 255 255 / 0.1),
								inset 0 0 0 1px rgb(226 103 47 / 0.5),
								0 2px 4px rgb(var(--shadow-rgb) / 0.5);
						"
					>
						<TriangleAlert
							class="h-4 w-4 stroke-2 text-orange-500 drop-shadow-[0_0_4px_rgb(226_103_47/0.7)]"
						/>
					</div>
					<h2 class="text-xs font-light tracking-[0.22em] text-cream-300 uppercase">Fehler</h2>
				</div>

				<button
					type="button"
					onclick={() => (fehlerOffen = false)}
					aria-label="Schließen"
					class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-cream-100/80 transition-transform active:scale-95"
					style="
						background-image: linear-gradient(145deg, #2d2e34 0%, #212227 100%);
						box-shadow:
							inset 0 1px 0 rgb(255 255 255 / 0.08),
							inset 0 0 0 1px rgb(255 255 255 / 0.03),
							0 2px 4px rgb(var(--shadow-rgb) / 0.5),
							0 6px 12px rgb(var(--shadow-rgb) / 0.4);
					"
				>
					<X class="h-4 w-4 stroke-[1.75]" />
				</button>
			</div>

			<!-- Meldungen: eingelassene Flächen -->
			<ul class="flex flex-col gap-2.5">
				{#each fehlerListe as f (f.quelle)}
					<li
						class="rounded-2xl px-4 py-3"
						style="
							background-color: rgb(0 0 0 / 0.22);
							box-shadow:
								inset 0 2px 5px rgb(0 0 0 / 0.45),
								inset 0 0 0 1px rgb(255 255 255 / 0.03),
								0 1px 0 rgb(255 255 255 / 0.06);
						"
					>
						<span
							class="block text-[10px] font-light tracking-[0.22em] text-cream-300/60 uppercase"
						>
							{f.quelle}
						</span>
						<span class="mt-1 block text-sm break-words text-cream-100">{f.text}</span>
					</li>
				{/each}
			</ul>

			<!-- Aktion: gleicher Knopf-Stil wie die Klingel -->
			<button
				type="button"
				onclick={fehlerLoeschen}
				class="flex h-10 w-full cursor-pointer items-center justify-center rounded-full text-[11px] font-medium tracking-wide text-cream-100/80 uppercase transition-transform active:scale-95"
				style="
					background-image: linear-gradient(145deg, #2d2e34 0%, #212227 100%);
					box-shadow:
						inset 0 1px 0 rgb(255 255 255 / 0.08),
						inset 0 0 0 1px rgb(255 255 255 / 0.03),
						0 2px 4px rgb(var(--shadow-rgb) / 0.5),
						0 6px 12px rgb(var(--shadow-rgb) / 0.4);
				"
			>
				Meldungen löschen
			</button>
		</div>
	</div>
{/if}

<style>
	/* Pille: kleine erhabene Fläche, Licht von oben links (Status-Icon bei Fehlern) */
	.pille {
		background-image: linear-gradient(145deg, #2d2e34 0%, #212227 100%);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.1),
			inset 0 0 0 1px rgb(255 255 255 / 0.04),
			0 2px 4px rgb(var(--shadow-rgb) / 0.5),
			0 5px 10px rgb(var(--shadow-rgb) / 0.35);
	}

	/* Warnung: zusätzlich feine orangene Kante */
	.pille-stumm {
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.1),
			inset 0 0 0 1px rgb(226 103 47 / 0.55),
			0 2px 4px rgb(var(--shadow-rgb) / 0.5),
			0 5px 10px rgb(var(--shadow-rgb) / 0.35);
	}

	/* Bühne: weicher Farbverlauf hinter dem Schieber. Ohne etwas Buntes dahinter
	   gäbe es für das Milchglas nichts zu verwischen. */
	.buehne::before {
		content: '';
		position: absolute;
		inset: -14px -10px;
		z-index: -1;
		border-radius: 9999px;
		background:
			radial-gradient(60% 140% at 15% 100%, rgb(226 103 47 / 0.6), transparent 70%),
			radial-gradient(55% 140% at 50% 115%, rgb(214 62 62 / 0.5), transparent 70%),
			radial-gradient(60% 140% at 85% 100%, rgb(42 157 184 / 0.6), transparent 70%);
		filter: blur(14px);
		pointer-events: none;
	}

	/* Glas: durchscheinende Fläche mit feiner heller Kante, verwischt, was dahinter liegt */
	.glas {
		background-image: linear-gradient(135deg, rgb(255 255 255 / 0.12) 0%, rgb(255 255 255 / 0.03) 100%);
		border: 1px solid rgb(255 255 255 / 0.14);
		-webkit-backdrop-filter: blur(14px) saturate(150%);
		backdrop-filter: blur(14px) saturate(150%);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.18),
			0 8px 24px rgb(var(--shadow-rgb) / 0.35);
	}

	/* Türknopf: eloxiertes Aluminium, fast schwarz */
	.tuer-knopf {
		background:
			repeating-conic-gradient(from 0deg, rgb(255 255 255 / 0.035) 0deg 2deg, transparent 2deg 4deg),
			conic-gradient(
				from 20deg,
				#2b2c32,
				#4a4c55,
				#1d1e22,
				#3c3e46,
				#2b2c32,
				#494b54,
				#1d1e22,
				#3c3e46,
				#2b2c32
			);
		box-shadow:
			inset 0 0 0 1px rgb(255 255 255 / 0.1),
			inset 0 1px 0 rgb(255 255 255 / 0.28),
			0 2px 3px rgb(var(--shadow-rgb) / 0.7),
			0 5px 10px rgb(var(--shadow-rgb) / 0.55);
	}
</style>
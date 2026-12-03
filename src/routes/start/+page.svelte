<!-- src/routes/start/+page.svelte -->
 <!-- Ref: https://www.behance.net/gallery/145348115/Smart-Home?utm_source=Pinterest&utm_medium=organic-->
<script lang="ts">
	import { untrack } from 'svelte';
	import Viewport from '$lib/components/Viewport.svelte';
	import Bell from '@lucide/svelte/icons/bell';
	import BellOff from '@lucide/svelte/icons/bell-off';
	import Check from '@lucide/svelte/icons/check';
	import ChevronsRight from '@lucide/svelte/icons/chevrons-right';
	import Droplets from '@lucide/svelte/icons/droplets';
	import Thermometer from '@lucide/svelte/icons/thermometer';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import X from '@lucide/svelte/icons/x';
	import { startAuthentication } from '@simplewebauthn/browser';

	// Einträge des horizontalen Menüs (hier ergänzen oder umsortieren)
	const TABS = [
		{ id: 'haus', label: 'Haus' },
		{ id: 'bad', label: 'Bad' },
		{ id: 'keller', label: 'Keller' }
	] as const;

	type TabId = (typeof TABS)[number]['id'];

	let aktiv = $state<TabId>('haus');

	// ---------------------------------------------------------------------
	// Verbrauch (Platzhalter, später aus dem Store)
	// ---------------------------------------------------------------------
	let pvKwh = $state(1.2); // heute erzeugt und selbst verbraucht
	let netzKwh = $state(12); // heute aus dem Netz bezogen
	let monatKwh = $state(51); // Verbrauch im laufenden Monat

	// Haus (Platzhalter, später aus dem Store)
	let raumTemp = $state(21.0); // °C
	let warmwasserTemp = $state(41.5); // °C

	const gesamtKwh = $derived(pvKwh + netzKwh);
	const pvAnteil = $derived(gesamtKwh > 0 ? pvKwh / gesamtKwh : 0);

	const fmt = (v: number, stellen = 1) =>
		v.toLocaleString('de-DE', { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

	// ---------------------------------------------------------------------
	// Gauge-Ring
	// ---------------------------------------------------------------------
	const SWEEP = 270; // Grad, die Öffnung liegt unten
	const START = 225; // Grad im Kegelverlauf (0 = oben, im Uhrzeigersinn): 225 = unten links
	const FADE_MAX = 120; // Grad, maximale Länge des Verlaufs an den äußeren Enden

	// basis = Grundfarbe, hell = hellerer Ton, der im Verlauf kurz vor dem Ausblenden aufleuchtet
	const ORANGE = { basis: '226 103 47', hell: '244 166 88' };
	const TEAL = { basis: '42 157 184', hell: '92 196 220' };

	type Segment = { farbe: typeof ORANGE; von: number; bis: number };

	const farbe = (rgb: string, alpha: number) => `rgb(${rgb} / ${alpha})`;
	const deg = (v: number) => `${v.toFixed(2)}deg`;

	// Schwache Spur, die den Bogen auch dort andeutet, wo er ins Dunkle ausläuft
	const SPUR = `conic-gradient(from ${START}deg, rgb(255 255 255 / 0.04) 0deg ${SWEEP}deg, transparent ${SWEEP}deg)`;

	/**
	 * Kegelverlauf der Farben: PV (Orange) beginnt links unten, Netz (Teal) endet rechts unten.
	 * An den äußeren Enden laufen beide über einen helleren Ton ins Dunkle aus. Dort, wo
	 * PV und Netz zusammentreffen, stoßen die vollen Farben mit harter Kante und ohne Lücke
	 * aneinander.
	 */
	const ringFarben = $derived.by((): string | null => {
		const pvEnde = SWEEP * pvAnteil;
		const segmente: Segment[] = [];
		if (pvKwh > 0) segmente.push({ farbe: ORANGE, von: 0, bis: pvEnde });
		if (netzKwh > 0) segmente.push({ farbe: TEAL, von: pvEnde, bis: SWEEP });
		if (segmente.length === 0) return null;

		// Anteil des Segments, über den der Verlauf laufen darf (bei nur einem Segment an beiden Enden)
		const anteil = segmente.length === 1 ? 0.45 : 0.9;
		const stops: string[] = [];

		segmente.forEach((s, i) => {
			const c = s.farbe;
			const f = Math.min(FADE_MAX, (s.bis - s.von) * anteil);

			if (i === 0) {
				stops.push(
					`${farbe(c.basis, 0)} ${deg(s.von)}`,
					`${farbe(c.hell, 0.9)} ${deg(s.von + f * 0.6)}`,
					`${farbe(c.basis, 1)} ${deg(s.von + f)}`
				);
			} else {
				stops.push(`${farbe(c.basis, 1)} ${deg(s.von)}`);
			}

			if (i === segmente.length - 1) {
				stops.push(
					`${farbe(c.basis, 1)} ${deg(s.bis - f)}`,
					`${farbe(c.hell, 0.9)} ${deg(s.bis - f * 0.4)}`,
					`${farbe(c.basis, 0)} ${deg(s.bis)}`
				);
			} else {
				stops.push(`${farbe(c.basis, 1)} ${deg(s.bis)}`);
			}
		});

		return `conic-gradient(from ${START}deg, ${stops.join(', ')})`;
	});

	const ringHintergrund = $derived(ringFarben ? `${ringFarben}, ${SPUR}` : SPUR);

	// ---------------------------------------------------------------------
	// Haustür: Klingel
	// ---------------------------------------------------------------------
	let klingelAktiv = $state(true); // true = Klingel an, false = Klingel stumm
	let mutedUntil = $state<number | null>(null);
	let klingelBusy = $state(false);
	let klingelFehler = $state('');

	const mutedBisText = $derived(
		mutedUntil
			? new Date(mutedUntil).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
			: ''
	);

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

	// Zustand vom Server holen (beim Start, nach Ablauf oder Umschalten von einem anderen Gerät)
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

	// Beim Öffnen, danach alle 30 s und beim Zurückkehren in die App abgleichen
	$effect(() => {
		untrack(() => syncKlingel());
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
	// Haustür: Türöffner (Slide to Unlock)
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
	// Haustür: Status und Fehler-Popup
	// ---------------------------------------------------------------------
	let fehlerOffen = $state(false);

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

<svelte:head>
	<title>Dahoam</title>
</svelte:head>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (fehlerOffen = false)} />

<Viewport>
	<!-- Kopfbereich: Titel + Tab-Menü -->
	<header class="shrink-0 px-4 pt-4">
		<h1 class="font-handwriting text-4xl leading-none font-semibold text-cream-100">
			Dahoam is <span class="text-orange-500">Dahoam</span>
		</h1>

		<!-- Tab-Menü: zentriert, ohne Unterstrich, aktiver Eintrag hell -->
		<div
			role="tablist"
			aria-label="Bereiche"
			class="no-scrollbar mx-auto mt-6 flex w-fit max-w-full items-end gap-8 overflow-x-auto px-3 pt-4"
		>
			{#each TABS as tab (tab.id)}
				<button
					type="button"
					role="tab"
					id="tab-{tab.id}"
					aria-selected={aktiv === tab.id}
					aria-controls="panel-{tab.id}"
					onclick={() => (aktiv = tab.id)}
					class="shrink-0 text-lg leading-none font-medium transition-colors {aktiv === tab.id
						? 'text-cream-100'
						: 'text-cream-300/45 active:text-cream-100'}"
				>
					{tab.label}
				</button>
			{/each}
		</div>
	</header>

	<!-- Inhalt des aktiven Tabs -->
	<main class="no-scrollbar flex min-h-0 w-full flex-1 flex-col overflow-y-auto px-10 pt-12 pb-3">
		{#if aktiv === 'haus'}
			<div
				role="tabpanel"
				id="panel-haus"
				aria-labelledby="tab-haus"
				class="flex flex-col items-center justify-center gap-7"
			>
				<!-- Gauge: Beschriftung sitzt in den oberen Ecken, dort ist neben dem Kreis Platz -->
				<div class="w-full">
					<div class="mb-2 flex items-start justify-between px-1">
						<h2 class="text-xs font-light tracking-[0.22em] text-cream-300 uppercase">
							Verbrauch
						</h2>

						<div class="text-right leading-tight">
							<div class="text-sm font-semibold text-cream-100 tabular-nums">
								{fmt(monatKwh, 0)}<span class="ml-1 font-light text-cream-300">kWh</span>
							</div>
							<div class="text-xs font-light text-cream-300/70">diesen Monat</div>
						</div>
					</div>

					<div
						class="gauge relative mx-auto aspect-square w-[90%]"
						role="img"
						aria-label="Heute gesamt {fmt(gesamtKwh)} Kilowattstunden, davon {fmt(
							pvKwh
						)} aus PV und {fmt(netzKwh)} aus dem Netz"
					>
						<!-- Glow: unscharfe Kopie des Ringes, nimmt die Farben des Verlaufs mit -->
						{#if ringFarben}
							<div class="gauge-glow absolute inset-[8%]" aria-hidden="true">
								<div class="gauge-ring h-full w-full rounded-full" style:background={ringFarben}></div>
							</div>
						{/if}

						<!-- Ring: Öffnung unten, PV und Netz berühren sich -->
						<div class="gauge-ring-huelle absolute inset-[8%]">
							<div class="gauge-ring h-full w-full rounded-full" style:background={ringHintergrund}></div>
						</div>

						<!-- Mitte: schlichte, erhabene Scheibe -->
						<div
							class="gauge-scheibe absolute inset-[23%] flex items-center justify-center rounded-full"
						>
							<div class="flex items-baseline gap-[0.2em]">
								<span class="gauge-wert font-bold text-cream-100 tabular-nums">{fmt(gesamtKwh)}</span>
								<span class="gauge-einheit font-light text-cream-300">kWh</span>
							</div>
						</div>
					</div>
				</div>

				<!-- Erzeugt und bezogen nebeneinander: näher an der Gauge -->
				<div class="mt-2 grid w-full max-w-xs grid-cols-2 divide-x divide-ink-800">
					<div class="px-3 text-center">
						<div class="text-2xl font-semibold text-orange-500 tabular-nums">
							{fmt(pvKwh)}<span class="ml-1 text-sm font-light text-cream-300">kWh</span>
						</div>
						<div class="mt-0.5 text-xs font-light tracking-wide text-cream-300/70">PV-Erzeugung</div>
					</div>
					<div class="px-3 text-center">
						<div class="text-2xl font-semibold text-teal-500 tabular-nums">
							{fmt(netzKwh)}<span class="ml-1 text-sm font-light text-cream-300">kWh</span>
						</div>
						<div class="mt-0.5 text-xs font-light tracking-wide text-cream-300/70">Netzbezug</div>
					</div>
				</div>

				<!-- Haus: Raumtemperatur und Warmwasser: deutlich abgesetzt -->
				<div class="mt-9 grid w-full max-w-xs grid-cols-2 gap-4 px-1">
					<div class="flex items-start gap-3">
						<Thermometer class="mt-0.5 h-9 w-9 shrink-0 stroke-[1.25] text-cream-300/60" />
						<div>
							<div class="text-3xl leading-none font-bold text-cream-100 tabular-nums">
								{fmt(raumTemp)}<span class="ml-1 align-top text-xs font-light text-cream-300">°C</span>
							</div>
							<div class="mt-1.5 text-sm text-cream-100">Temperatur</div>
						</div>
					</div>

					<div class="flex items-start gap-3">
						<Droplets class="mt-0.5 h-9 w-9 shrink-0 stroke-[1.25] text-cream-300/60" />
						<div>
							<div class="text-3xl leading-none font-bold text-cream-100 tabular-nums">
								{fmt(warmwasserTemp)}<span class="ml-1 align-top text-xs font-light text-cream-300"
									>°C</span
								>
							</div>
							<div class="mt-1.5 text-sm text-cream-100">Warmwasser</div>
						</div>
					</div>
				</div>

				<!-- Haustür: Klingel und Türöffner -->
				<div class="flex w-full flex-col gap-3 pb-2">
					<div class="grid grid-cols-[1fr_auto_1fr] items-center px-1">
						<h2 class="text-xs font-light tracking-[0.22em] text-cream-300 uppercase">Haustür</h2>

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

					<!-- Schieber im Glas-Effekt; die Bühne dahinter liefert Farbe für den Weichzeichner -->
					<div class="buehne relative isolate">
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
								aria-label={tuerEntriegelt
									? 'Tür ist entriegelt'
									: 'Zum Entriegeln nach rechts schieben'}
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
			</div>
		{:else if aktiv === 'bad'}
			<div
				role="tabpanel"
				id="panel-bad"
				aria-labelledby="tab-bad"
				class="flex flex-col gap-3"
			>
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

<!-- Fehler-Popup (Türöffner und Klingel) -->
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

<style>
	/* Gauge: Schriftgrößen skalieren mit der Breite der Anzeige */
	.gauge {
		container-type: inline-size;
	}

	.gauge-wert {
		font-size: 15cqw;
		line-height: 1;
	}

	.gauge-einheit {
		font-size: 6cqw;
	}

	/* Glow: der Ring selbst ist maskiert, der Weichzeichner sitzt deshalb auf der Hülle */
	.gauge-glow {
		filter: blur(3.2cqw);
		opacity: 0.75;
	}

	/* Ring: Ausschnitt aus einem Kreis, innen 58 % und außen 84 % der Gauge-Breite.
	   Die Hülle trägt den Schatten, weil die Maske am Ring selbst ihn sonst abschneiden würde. */
	.gauge-ring-huelle {
		filter: drop-shadow(0 3px 5px rgb(var(--shadow-rgb) / 0.5));
	}

	.gauge-ring {
		-webkit-mask: radial-gradient(
			circle farthest-side,
			transparent 68.6%,
			#000 69%,
			#000 99.4%,
			transparent 100%
		);
		mask: radial-gradient(
			circle farthest-side,
			transparent 68.6%,
			#000 69%,
			#000 99.4%,
			transparent 100%
		);
	}

	/* Mitte: schlichte erhabene Scheibe, Licht von oben links */
	.gauge-scheibe {
		background-image: linear-gradient(145deg, #2d2e34 0%, #212227 100%);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.08),
			inset 0 0 0 1px rgb(255 255 255 / 0.03),
			0 3px 6px rgb(var(--shadow-rgb) / 0.5),
			0 10px 20px rgb(var(--shadow-rgb) / 0.45);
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
			radial-gradient(55% 140% at 50% 115%, rgb(124 77 216 / 0.5), transparent 70%),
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

	/* Knopf im Glas: heller und milchig */
	.tuer-knopf {
		background-image: linear-gradient(145deg, rgb(255 255 255 / 0.24), rgb(255 255 255 / 0.08));
		border: 1px solid rgb(255 255 255 / 0.25);
		-webkit-backdrop-filter: blur(8px);
		backdrop-filter: blur(8px);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.3),
			0 4px 10px rgb(var(--shadow-rgb) / 0.4);
	}
</style>
<!-- src/routes/start/+page.svelte -->
<!-- Ref: https://www.behance.net/gallery/145348115/Smart-Home?utm_source=Pinterest&utm_medium=organic -->
<script lang="ts">
	import type { PageProps } from './$types';
	import { dev } from '$app/environment';

	import Viewport from '$lib/components/Viewport.svelte';
	import AppHeader from '$lib/components/AppHeader.svelte';
	import DotNav from '$lib/components/DotNav.svelte';
	import Rollos from '$lib/components/home/Rollos.svelte';
	import Verbrauch from '$lib/components/home/Verbrauch.svelte';
	import Waerme from '$lib/components/home/Waerme.svelte';
	import Tuer from '$lib/components/home/Tuer.svelte';

	import Bad from '$lib/components/home/Bad.svelte';
	import Keller from '$lib/components/home/Keller.svelte';

	let { data }: PageProps = $props();

	// Einträge in Reihenfolge von oben nach unten (entspricht den Punkten im DotNav)
	const TABS = [
		{ id: 'haus', label: 'Haus' },
		{ id: 'rollos', label: 'Rollos' },
		{ id: 'bad', label: 'Bad' },
		{ id: 'keller', label: 'Keller' }
	] as const;

	type TabId = (typeof TABS)[number]['id'];

	let aktiv = $state<TabId>('haus');

	const indexVon = (id: TabId) => TABS.findIndex((t) => t.id === id);

	function waehle(id: TabId) {
		if (id === aktiv) return;
		aktiv = id;
	}

	// ---------------------------------------------------------------------
	// Übergang zwischen den Tabs: alle Panels bleiben im DOM, damit
	// Glas-Effekte, Masken und Bilder auf Mobile nicht neu aufgebaut werden.
	// Jedes Panel hat IMMER eine Transform (translate3d) und eine eigene Ebene
	// (.tab-panel mit will-change), sonst wird die Ebene am Ende der Animation
	// verworfen und neu gerastert, und das ist als Flackern sichtbar.
	// ---------------------------------------------------------------------
	const reduziert = () =>
		typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	const TRANSITION_EIN = 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease-out';
	const TRANSITION_AUS = 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease-in';
	const NULL_VERSATZ = 'translate3d(0, 0, 0)';
	const VERSATZ = 64; // px, Mindestabstand, in dem inaktive Panels über bzw. unter dem aktiven geparkt sind
	const AUSLAUF = 48; // px, so weit gleitet der abgehende Inhalt über die Fingerposition hinaus

	// Aktueller Parkabstand. Beim Wechsel wird er auf mindestens "Wischweg + Auslauf" gesetzt, damit der
	// abgehende Inhalt immer in Wischrichtung weitergleitet und nie zurückspringt.
	let abstand = $state(VERSATZ);

	// Das Panel des aktiven Tabs; der Versatz wird direkt am Element gesetzt, nicht über State.
	let panelEl = $state<HTMLElement>();
	let panelRefs = $state<Partial<Record<TabId, HTMLDivElement>>>({});

	$effect(() => {
		panelEl = panelRefs[aktiv];
	});

	function panelStyle(id: TabId) {
		if (reduziert()) {
			return id === aktiv
				? `opacity: 1; transform: ${NULL_VERSATZ};`
				: `opacity: 0; transform: ${NULL_VERSATZ}; pointer-events: none;`;
		}
		if (id === aktiv) {
			return `opacity: 1; transform: ${NULL_VERSATZ}; transition: ${TRANSITION_EIN};`;
		}
		// Tabs oberhalb des aktiven liegen oben, Tabs darunter unten
		const y = indexVon(id) < indexVon(aktiv) ? -abstand : abstand;
		return `opacity: 0; transform: translate3d(0, ${y}px, 0); transition: ${TRANSITION_AUS}; pointer-events: none;`;
	}

	// ---------------------------------------------------------------------
	// Tabs per vertikalem Wischen wechseln: der Inhalt folgt dem Finger und gleitet beim Loslassen weiter.
	// Nach oben wischen = nächster Tab (unterer Punkt), nach unten = vorheriger Tab.
	// <main> hat touch-action: none, deshalb scrollt der Browser nie selbst. Alle Panels müssen
	// auf einen Bildschirm passen.
	// ---------------------------------------------------------------------
	const SWIPE_MIN_DY = 80; // px, so weit muss gezogen werden
	const SWIPE_MIN_SPEED = 0.5; // px/ms, ein schneller Wisch genügt auch bei kurzer Strecke
	const SWIPE_RICHTUNGSFAKTOR = 1.5; // vertikal muss deutlich stärker sein als horizontal
	const SWIPE_START = 10; // px, ab hier wird entschieden, ob vertikal oder nicht
	const GUMMIBAND = 0.25; // am ersten und letzten Tab folgt der Inhalt nur zu einem Viertel

	type Swipe = { x: number; y: number; t: number; modus: 'offen' | 'wischen' | 'ignoriert' };
	let swipe: Swipe | null = null;
	let geswischt = false; // verhindert einen Klick direkt nach dem Wischen

	// Keine Wisch-Geste auf Elementen, die selbst gezogen werden (Türschieber hat touch-action: none)
	// und nicht innerhalb von Popups und Drawern
	function istSperrzone(start: EventTarget | null, wurzel: EventTarget | null) {
		for (let el = start as HTMLElement | null; el && el !== wurzel; el = el.parentElement) {
			if (el.matches('dialog, [role="dialog"], input, textarea, select')) return true;
			if (getComputedStyle(el).touchAction === 'none') return true;
		}
		return false;
	}

	const nachbar = (dy: number) => TABS[indexVon(aktiv) + (dy < 0 ? 1 : -1)];

	function zurueckGleiten() {
		if (!panelEl) return;
		panelEl.style.transition = 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)';
		// Nicht '' setzen: ohne Transform fällt die Compositing-Ebene weg
		panelEl.style.transform = NULL_VERSATZ;
	}

	function onPointerDown(e: PointerEvent) {
		// Maus ausgenommen, damit Textmarkieren am Desktop keinen Tab wechselt
		if (e.pointerType === 'mouse' || !e.isPrimary) return;
		geswischt = false;
		swipe = istSperrzone(e.target, e.currentTarget)
			? null
			: { x: e.clientX, y: e.clientY, t: e.timeStamp, modus: 'offen' };
	}

	function onPointerMove(e: PointerEvent) {
		if (!swipe || swipe.modus === 'ignoriert') return;
		const dx = e.clientX - swipe.x;
		const dy = e.clientY - swipe.y;

		if (swipe.modus === 'offen') {
			if (Math.abs(dx) < SWIPE_START && Math.abs(dy) < SWIPE_START) return;
			swipe.modus = Math.abs(dy) > Math.abs(dx) * SWIPE_RICHTUNGSFAKTOR ? 'wischen' : 'ignoriert';
			if (swipe.modus === 'ignoriert') return;
			geswischt = true;
			if (panelEl) panelEl.style.transition = 'none';
		}

		// Gummiband, wenn es in diese Richtung keinen weiteren Tab gibt
		const versatz = nachbar(dy) ? dy : dy * GUMMIBAND;
		if (panelEl) panelEl.style.transform = `translate3d(0, ${versatz}px, 0)`;
	}

	function onPointerUp(e: PointerEvent) {
		if (!swipe) return;
		const s = swipe;
		swipe = null;
		if (s.modus !== 'wischen') return;

		const dy = e.clientY - s.y;
		const tempo = Math.abs(dy) / Math.max(e.timeStamp - s.t, 1);
		const genug = Math.abs(dy) >= SWIPE_MIN_DY || (tempo >= SWIPE_MIN_SPEED && Math.abs(dy) > 24);
		const ziel = nachbar(dy);

		if (ziel && genug) {
			// Der alte Inhalt gleitet vom aktuellen Versatz aus in Wischrichtung weiter und blendet aus,
			// der neue gleitet ein. Der Parkabstand liegt dafür immer hinter der Fingerposition.
			abstand = Math.max(VERSATZ, Math.abs(dy) + AUSLAUF);
			waehle(ziel.id);
		} else {
			zurueckGleiten();
		}
	}

	function onPointerCancel() {
		if (swipe?.modus === 'wischen') zurueckGleiten();
		swipe = null;
	}

	// ---------------------------------------------------------------------
	// Nur im Dev-Modus: warnen, wenn ein Panel höher ist als der Bildschirm
	// (ohne Scrollen wäre der Rest unerreichbar)
	// ---------------------------------------------------------------------
	$effect(() => {
		if (!dev) return;
		const pruefen = () => {
			for (const t of TABS) {
				const el = panelRefs[t.id];
				if (el && el.scrollHeight > el.clientHeight + 1) {
					console.warn(
						`[start] Panel "${t.id}" ist ${el.scrollHeight - el.clientHeight}px zu hoch für den Bildschirm`
					);
				}
			}
		};
		pruefen();
		window.addEventListener('resize', pruefen);
		return () => window.removeEventListener('resize', pruefen);
	});
</script>

<svelte:head>
	<title>Dahoam</title>
</svelte:head>

<Viewport>
	<!-- Kopfbereich: Titel -->
	<header class="shrink-0 px-4 pt-3">
		<AppHeader title="Dahoam is Dahoam" />
	</header>

	<!-- Wrapper: bezieht den Punkt-Indikator auf die Höhe des Tab-Inhalts -->
	<div class="relative flex min-h-0 w-full flex-1 flex-col">
		<!-- Indikator am linken Rand, nicht bedienbar -->
		<DotNav tabs={TABS} {aktiv} />

		<!-- Inhalt der Tabs. touch-none: der Browser übernimmt keine Gesten, sonst bricht er sie
		     mit pointercancel ab. overflow-hidden: nichts scrollt, jedes Panel passt auf den Bildschirm. -->
		<main
			class="no-scrollbar flex min-h-0 w-full flex-1 touch-none flex-col overflow-hidden pt-2"
			onpointerdown={onPointerDown}
			onpointermove={onPointerMove}
			onpointerup={onPointerUp}
			onpointercancel={onPointerCancel}
			onclickcapture={(e) => {
				if (!geswischt) return;
				geswischt = false;
				e.stopPropagation();
				e.preventDefault();
			}}
		>
			<!-- Raster: alle Panels liegen übereinander und bleiben dauerhaft im DOM.
			     inert statt aria-hidden: inaktive Panels sind weder fokussierbar noch für Screenreader sichtbar. -->
			<div class="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)]">
				<div
					bind:this={panelRefs.haus}
					role="tabpanel"
					id="panel-haus"
					aria-label="Haus"
					inert={aktiv !== 'haus'}
					style={panelStyle('haus')}
					class="tab-panel col-start-1 row-start-1 flex h-full min-h-0 w-full flex-col overflow-hidden px-10"
				>
					<!-- Spalte füllt die Höhe: Verbrauch (flex-1) nimmt den Rest, Wärme und Haustür
					     (shrink-0) bleiben in natürlicher Größe, der Abstand wächst mit der Bildschirmhöhe -->
					<div class="flex min-h-0 w-full flex-1 flex-col gap-[clamp(0.75rem,2.5dvh,1.5rem)] pb-4">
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
				</div>

				<div
					bind:this={panelRefs.rollos}
					role="tabpanel"
					id="panel-rollos"
					aria-label="Rollos"
					inert={aktiv !== 'rollos'}
					style={panelStyle('rollos')}
					class="tab-panel col-start-1 row-start-1 flex h-full min-h-full w-full flex-1 flex-col overflow-hidden px-10"
				>
					<Rollos />
				</div>

				<div
					bind:this={panelRefs.bad}
					role="tabpanel"
					id="panel-bad"
					aria-label="Bad"
					inert={aktiv !== 'bad'}
					style={panelStyle('bad')}
					class="tab-panel col-start-1 row-start-1 flex h-full min-h-full w-full flex-1 flex-col overflow-hidden px-10"
				>
					<Bad
						initial={data.badLuefter ?? { modus: 'AUTO', laeuft: false, timerEndsAt: null }}
					/>
				</div>

				<div
					bind:this={panelRefs.keller}
					role="tabpanel"
					id="panel-keller"
					aria-label="Keller"
					inert={aktiv !== 'keller'}
					style={panelStyle('keller')}
					class="tab-panel col-start-1 row-start-1 flex h-full min-h-full w-full flex-1 flex-col overflow-hidden px-10"
				>
					<Keller />
				</div>
			</div>
		</main>
	</div>
</Viewport>

<style>
	/* Dauerhaft eigene Compositing-Ebene pro Panel. will-change: opacity macht das Panel außerdem
	   durchgehend zum "Backdrop Root", damit sich die Glas-Flächen am Ende der Überblendung
	   nicht plötzlich anders verhalten. */
	.tab-panel {
		will-change: transform, opacity;
		backface-visibility: hidden;
		-webkit-backface-visibility: hidden;
	}
</style>
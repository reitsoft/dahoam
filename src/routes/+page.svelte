<!-- src/routes/start/+page.svelte -->
<!-- Ref: https://www.behance.net/gallery/145348115/Smart-Home?utm_source=Pinterest&utm_medium=organic -->
<script lang="ts">
	import type { PageProps } from './$types';

	import Viewport from '$lib/components/Viewport.svelte';
	import AppHeader from '$lib/components/AppHeader.svelte';
	import Rollos from '$lib/components/home/Rollos.svelte';
	import Verbrauch from '$lib/components/home/Verbrauch.svelte';
	import Waerme from '$lib/components/home/Waerme.svelte';
	import Tuer from '$lib/components/home/Tuer.svelte';

	import Bad from '$lib/components/home/Bad.svelte';
	import Keller from '$lib/components/home/Keller.svelte';

	let { data }: PageProps = $props();

	// Einträge des horizontalen Menüs (hier ergänzen oder umsortieren)
	const TABS = [
		{ id: 'haus', label: 'Haus' },
		{ id: 'rollos', label: 'Rollos' },
		{ id: 'bad', label: 'Bad' },
		{ id: 'keller', label: 'Keller' }
	] as const;

	type TabId = (typeof TABS)[number]['id'];

	let aktiv = $state<TabId>('haus');

	// +1: der neue Tab liegt rechts vom alten (Inhalt fährt von rechts ein), -1: links
	let richtung = $state(1);

	const indexVon = (id: TabId) => TABS.findIndex((t) => t.id === id);

	function waehle(id: TabId) {
		if (id === aktiv) return;
		richtung = indexVon(id) > indexVon(aktiv) ? 1 : -1;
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
		const istVorheriger = indexVon(id) < indexVon(aktiv);
		const x = istVorheriger ? -64 : 64;
		return `opacity: 0; transform: translate3d(${x}px, 0, 0); transition: ${TRANSITION_AUS}; pointer-events: none;`;
	}

	// ---------------------------------------------------------------------
	// Tabs per Wischen wechseln: der Inhalt folgt dem Finger und gleitet beim Loslassen weiter
	// ---------------------------------------------------------------------
	const SWIPE_MIN_DX = 70; // px, so weit muss gezogen werden
	const SWIPE_MIN_SPEED = 0.5; // px/ms, ein schneller Wisch genügt auch bei kurzer Strecke
	const SWIPE_RICHTUNGSFAKTOR = 1.5; // horizontal muss deutlich stärker sein als vertikal
	const SWIPE_START = 10; // px, ab hier wird entschieden, ob horizontal oder vertikal
	const GUMMIBAND = 0.25; // am ersten und letzten Tab folgt der Inhalt nur zu einem Viertel

	type Swipe = { x: number; y: number; t: number; modus: 'offen' | 'horizontal' | 'vertikal' };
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

	const nachbar = (dx: number) => TABS[indexVon(aktiv) + (dx < 0 ? 1 : -1)];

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
		if (!swipe || swipe.modus === 'vertikal') return;
		const dx = e.clientX - swipe.x;
		const dy = e.clientY - swipe.y;

		if (swipe.modus === 'offen') {
			if (Math.abs(dx) < SWIPE_START && Math.abs(dy) < SWIPE_START) return;
			swipe.modus = Math.abs(dx) > Math.abs(dy) * SWIPE_RICHTUNGSFAKTOR ? 'horizontal' : 'vertikal';
			if (swipe.modus === 'vertikal') return;
			geswischt = true;
			if (panelEl) panelEl.style.transition = 'none';
		}

		// Gummiband, wenn es in diese Richtung keinen weiteren Tab gibt
		const versatz = nachbar(dx) ? dx : dx * GUMMIBAND;
		if (panelEl) panelEl.style.transform = `translate3d(${versatz}px, 0, 0)`;
	}

	function onPointerUp(e: PointerEvent) {
		if (!swipe) return;
		const s = swipe;
		swipe = null;
		if (s.modus !== 'horizontal') return;

		const dx = e.clientX - s.x;
		const tempo = Math.abs(dx) / Math.max(e.timeStamp - s.t, 1);
		const genug = Math.abs(dx) >= SWIPE_MIN_DX || (tempo >= SWIPE_MIN_SPEED && Math.abs(dx) > 24);
		const ziel = nachbar(dx);

		if (ziel && genug) {
			// Der alte Inhalt gleitet vom aktuellen Versatz aus weiter, der neue gleitet ein
			waehle(ziel.id);
		} else {
			zurueckGleiten();
		}
	}

	function onPointerCancel() {
		if (swipe?.modus === 'horizontal') zurueckGleiten();
		swipe = null;
	}
</script>

<svelte:head>
	<title>Dahoam</title>
</svelte:head>

<Viewport>
	<!-- Kopfbereich: Titel + Tab-Menü -->
	<header class="shrink-0 px-4 pt-3">
		<AppHeader title="Dahoam is Dahoam" />

		<!-- Tab-Menü: zentriert, ohne Unterstrich, aktiver Eintrag hell -->
		<!--
		<div
			role="tablist"
			aria-label="Bereiche"
			class="mx-auto no-scrollbar flex w-fit max-w-full items-center overflow-x-auto"
		>
			{#each TABS as tab (tab.id)}
				<button
					type="button"
					role="tab"
					id="tab-{tab.id}"
					aria-selected={aktiv === tab.id}
					aria-controls="panel-{tab.id}"
					onclick={() => waehle(tab.id)}
					class="min-h-12 min-w-12 shrink-0 cursor-pointer touch-manipulation px-6 py-3 text-lg leading-none font-medium transition-colors [-webkit-tap-highlight-color:transparent] {aktiv ===
					tab.id
						? 'text-cream-100'
						: 'text-cream-300/45 active:text-cream-100'}"
				>
					{tab.label}
				</button>
			{/each}
		</div>
		-->
	</header>

	<!-- Inhalt der Tabs. touch-pan-y: vertikal scrollt der Browser, horizontale Gesten
	     gehören der Seite (sonst bricht er sie mit pointercancel ab). overflow-hidden verhindert
	     eine Scrollleiste, solange der Inhalt gleitet. -->
	<main
		class="no-scrollbar flex min-h-0 w-full flex-1 touch-pan-y flex-col overflow-hidden pt-2"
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
				aria-labelledby="tab-haus"
				inert={aktiv !== 'haus'}
				style={panelStyle('haus')}
				class="tab-panel no-scrollbar col-start-1 row-start-1 flex min-h-0 touch-pan-y flex-col overflow-x-hidden overflow-y-auto px-10"
			>
				<div class="flex flex-col items-center justify-center gap-5">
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
				aria-labelledby="tab-rollos"
				inert={aktiv !== 'rollos'}
				style={panelStyle('rollos')}
				class="tab-panel no-scrollbar col-start-1 row-start-1 flex h-full min-h-full w-full flex-1 touch-pan-y flex-col overflow-x-hidden overflow-y-auto px-10"
			>
				<Rollos />
			</div>

			<div
				bind:this={panelRefs.bad}
				role="tabpanel"
				id="panel-bad"
				aria-labelledby="tab-bad"
				inert={aktiv !== 'bad'}
				style={panelStyle('bad')}
				class="tab-panel no-scrollbar col-start-1 row-start-1 flex h-full min-h-full w-full flex-1 touch-pan-y flex-col overflow-x-hidden overflow-y-auto px-10"
			>
				<Bad
					initial={data.badLuefter ?? { modus: 'AUTO', laeuft: false, timerEndsAt: null }}
				/>
			</div>

			<div
				bind:this={panelRefs.keller}
				role="tabpanel"
				id="panel-keller"
				aria-labelledby="tab-keller"
				inert={aktiv !== 'keller'}
				style={panelStyle('keller')}
				class="tab-panel no-scrollbar col-start-1 row-start-1 flex h-full min-h-full w-full flex-1 touch-pan-y flex-col overflow-x-hidden overflow-y-auto px-10"
			>
				<Keller />
			</div>
		</div>
	</main>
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
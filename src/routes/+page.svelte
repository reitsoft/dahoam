<!-- src/routes/start/+page.svelte -->
<!-- Ref: https://www.behance.net/gallery/145348115/Smart-Home?utm_source=Pinterest&utm_medium=organic -->
<script lang="ts">
	import type { PageProps } from './$types';
	import { fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';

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
	// Übergang zwischen den Tabs: alter Inhalt gleitet aus, neuer gleitet ein
	// ---------------------------------------------------------------------
	const reduziert = () =>
		typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	const einblenden = () => ({
		x: richtung * 64,
		opacity: 0,
		duration: reduziert() ? 0 : 340,
		easing: cubicOut
	});

	const ausblenden = () => ({
		x: richtung * -64,
		opacity: 0,
		duration: reduziert() ? 0 : 200,
		easing: cubicOut
	});

	// ---------------------------------------------------------------------
	// Tabs per Wischen wechseln: der Inhalt folgt dem Finger und gleitet beim Loslassen weiter
	// ---------------------------------------------------------------------
	const SWIPE_MIN_DX = 70; // px, so weit muss gezogen werden
	const SWIPE_MIN_SPEED = 0.5; // px/ms, ein schneller Wisch genügt auch bei kurzer Strecke
	const SWIPE_RICHTUNGSFAKTOR = 1.5; // horizontal muss deutlich stärker sein als vertikal
	const SWIPE_START = 10; // px, ab hier wird entschieden, ob horizontal oder vertikal
	const GUMMIBAND = 0.25; // am ersten und letzten Tab folgt der Inhalt nur zu einem Viertel

	// Das Panel des aktiven Tabs; der Versatz wird direkt am Element gesetzt, nicht über State.
	// So bleibt er beim ausgleitenden alten Panel stehen, und das neue Panel startet bei 0.
	let panelEl = $state<HTMLElement>();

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
		panelEl.style.transform = '';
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
		if (panelEl) panelEl.style.transform = `translateX(${versatz}px)`;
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

	<!-- Inhalt des aktiven Tabs. touch-pan-y: vertikal scrollt der Browser, horizontale Gesten
	     gehören der Seite (sonst bricht er sie mit pointercancel ab). overflow-x-hidden verhindert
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
		<!-- Raster: alter und neuer Tab liegen während des Übergangs übereinander -->
		<div class="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)]">
			{#key aktiv}
				<div
				bind:this={panelEl}
				class="no-scrollbar col-start-1 row-start-1 flex min-h-0 touch-pan-y flex-col overflow-x-hidden overflow-y-auto px-10"
				in:fly={einblenden}
				out:fly={ausblenden}
			>
					{#if aktiv === 'haus'}
						<div
							role="tabpanel"
							id="panel-haus"
							aria-labelledby="tab-haus"
							class="flex flex-col items-center justify-center gap-5"
						>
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
					{:else if aktiv === 'rollos'}
						<div
							role="tabpanel"
							id="panel-rollos"
							aria-labelledby="tab-rollos"
							class="flex h-full min-h-full w-full flex-1 flex-col"
						>
							<Rollos />
						</div>
					{:else if aktiv === 'bad'}
						<div
							role="tabpanel"
							id="panel-bad"
							aria-labelledby="tab-bad"
							class="flex h-full min-h-full w-full flex-1 flex-col"
						>
							<Bad
								initial={data.badLuefter ?? { modus: 'AUTO', laeuft: false, timerEndsAt: null }}
							/>
						</div>
					{:else if aktiv === 'keller'}
						<div
							role="tabpanel"
							id="panel-keller"
							aria-labelledby="tab-keller"
							class="flex h-full min-h-full w-full flex-1 flex-col"
						>
							<Keller />
						</div>
					{/if}
				</div>
			{/key}
		</div>
	</main>
</Viewport>

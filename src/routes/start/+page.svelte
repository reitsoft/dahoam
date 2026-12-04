<!-- src/routes/start/+page.svelte -->
<!-- Ref: https://www.behance.net/gallery/145348115/Smart-Home?utm_source=Pinterest&utm_medium=organic -->
<script lang="ts">
	import type { PageProps } from './$types';
	import { fly } from 'svelte/transition';

	import Viewport from '$lib/components/Viewport.svelte';
	import AppHeader from '$lib/components/AppHeader.svelte';

	import Verbrauch from '$lib/components/home/Verbrauch.svelte';
	import Waerme from '$lib/components/home/Waerme.svelte';
	import Tuer from '$lib/components/home/Tuer.svelte';
	import Bad from '$lib/components/home/Bad.svelte';
	import Keller from '$lib/components/home/Keller.svelte';

	let { data }: PageProps = $props();

	// Einträge des horizontalen Menüs (hier ergänzen oder umsortieren)
	const TABS = [
		{ id: 'haus', label: 'Haus' },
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
	// Tabs per Wischen wechseln
	// ---------------------------------------------------------------------
	const SWIPE_MIN_DX = 60; // px, so weit muss horizontal gewischt werden
	const SWIPE_MAX_ZEIT = 600; // ms, langsames Ziehen zählt nicht als Wischen
	const SWIPE_RICHTUNGSFAKTOR = 1.5; // horizontal muss deutlich stärker sein als vertikal

	let swipe: { x: number; y: number; t: number } | null = null;

	// Keine Wisch-Geste auf Elementen, die selbst gezogen werden (Türschieber hat touch-action: none)
	// und nicht innerhalb von Popups und Drawern
	function istSperrzone(start: EventTarget | null, wurzel: EventTarget | null) {
		for (let el = start as HTMLElement | null; el && el !== wurzel; el = el.parentElement) {
			if (el.matches('dialog, [role="dialog"], input, textarea, select')) return true;
			if (getComputedStyle(el).touchAction === 'none') return true;
		}
		return false;
	}

	function onPointerDown(e: PointerEvent) {
		// Maus ausgenommen, damit Textmarkieren am Desktop keinen Tab wechselt
		if (e.pointerType === 'mouse' || !e.isPrimary) return;
		swipe = istSperrzone(e.target, e.currentTarget)
			? null
			: { x: e.clientX, y: e.clientY, t: e.timeStamp };
	}

	function onPointerUp(e: PointerEvent) {
		if (!swipe) return;
		const dx = e.clientX - swipe.x;
		const dy = e.clientY - swipe.y;
		const dt = e.timeStamp - swipe.t;
		swipe = null;

		if (Math.abs(dx) < SWIPE_MIN_DX) return;
		if (Math.abs(dx) < Math.abs(dy) * SWIPE_RICHTUNGSFAKTOR) return;
		if (dt > SWIPE_MAX_ZEIT) return;

		// Nach links wischen = nächster Tab, nach rechts = vorheriger
		const ziel = TABS[indexVon(aktiv) + (dx < 0 ? 1 : -1)];
		if (ziel) waehle(ziel.id);
	}

	function onPointerCancel() {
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
	</header>

	<!-- Inhalt des aktiven Tabs. touch-pan-y: vertikal scrollt der Browser, horizontale Gesten
	     gehören der Seite (sonst bricht er sie mit pointercancel ab). overflow-x-hidden verhindert
	     eine Scrollleiste, solange der Inhalt einfährt. -->
	<main
		class="no-scrollbar flex min-h-0 w-full flex-1 touch-pan-y flex-col overflow-x-hidden overflow-y-auto px-10 pt-2"
		onpointerdown={onPointerDown}
		onpointerup={onPointerUp}
		onpointercancel={onPointerCancel}
	>
		<!-- {#key}: bei jedem Wechsel neu aufgebaut, der neue Tab fährt ohne Ausblenden ein -->
		{#key aktiv}
			<div class="flex flex-1 flex-col" in:fly={{ x: richtung * 40, opacity: 1, duration: 220 }}>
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
				{:else if aktiv === 'bad'}
					<div
						role="tabpanel"
						id="panel-bad"
						aria-labelledby="tab-bad"
						class="flex h-full min-h-full w-full flex-1 flex-col"
					>
						<Bad initial={data.badLuefter ?? { modus: 'AUTO', laeuft: false, timerEndsAt: null }} />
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
	</main>
</Viewport>

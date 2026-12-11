<!-- src/lib/components/geraete/Geschirrspueler.svelte -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { fade } from 'svelte/transition';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Snowflake from '@lucide/svelte/icons/snowflake';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import DoorOpen from '@lucide/svelte/icons/door-open';
	import DoorClosed from '@lucide/svelte/icons/door-closed';
	import bild from '$lib/assets/geschirrspueler.svg';

	type GsState = {
		state: string | null;
		program: string | null;
		progress: number | null;
		endsAt: number | null;
		rinseAidLow: boolean;
		saltLow: boolean;
		doorOpen: boolean | null;
		fertigAm: number | null;
	};

	let {
		initial,
		onDetails
	}: {
		initial: GsState;
		onDetails?: () => void; // später: BottomDrawer öffnen
	} = $props();

    const TEST_LAEUFT = true; // zum Testen true, danach wieder false

	// Der Server ist die einzige Quelle der Wahrheit
	let gs = $state<GsState>(untrack(() => initial));

	const PROGRAMME: Record<string, string> = {
		'001': 'Auto 45-65°',
		Eco50: 'Eco 50°',
		Quick45: 'Express 45°',
		Quick65: 'Express 65°',
		Auto1: 'Auto 35-45°',
		Auto2: 'Auto 45-65°',
		Auto3: 'Auto 65-75°',
		Intensiv70: 'Intensiv 70°',
		Glas40: 'Glas 40°',
		GlassCare: 'Glas',
		NightWash: 'Leise',
		PreRinse: 'Vorspülen',
		MachineCare: 'Maschinenpflege',
		Kurz60: 'Kurz 60°'
	};

	const STATUS: Record<string, string> = {
		Inactive: 'Aus',
		Ready: 'Bereit',
		DelayedStart: 'Startet später',
		Pause: 'Pausiert',
		ActionRequired: 'Aktion nötig',
		Aborting: 'Abbruch',
		Error: 'Fehler'
	};

	const zeit = (ms: number) =>
		new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

	let programm = $derived(gs.program ? (PROGRAMME[gs.program] ?? gs.program) : '');
	let laeuft = $derived(TEST_LAEUFT || gs.state === 'Run');
	let fertig = $derived(gs.state === 'Finished');
	let prozent = $derived(Math.min(Math.max(Math.round(gs.progress ?? 0), 0), 100));

	let statusText = $derived(
		laeuft ? 'Läuft' : fertig ? 'Fertig' : gs.state ? (STATUS[gs.state] ?? gs.state) : '–'
	);
	let detail = $derived(
		laeuft
			? gs.endsAt
				? `Fertig um ${zeit(gs.endsAt)} Uhr`
				: 'Programm aktiv'
			: fertig && gs.fertigAm
				? `Fertig seit ${zeit(gs.fertigAm)} Uhr`
				: 'Keine aktive Zeit'
	);

	// --- Zustands-Icons (Klarspüler, Salz, Tür) mit Tooltip ---------------------------------

	type InfoKey = 'klarspueler' | 'salz' | 'tuer';
	type Ton = 'ok' | 'warn' | 'unbekannt';

	const TON_KLASSE: Record<Ton, string> = {
		ok: 'text-teal-500',
		warn: 'text-orange-500',
		unbekannt: 'text-cream-300/45'
	};

	let infos = $derived([
		{
			key: 'klarspueler' as InfoKey,
			icon: Sparkles,
			label: 'Klarspüler',
			status: gs.rinseAidLow ? 'Fast leer' : 'Füllstand OK',
			ton: (gs.rinseAidLow ? 'warn' : 'ok') as Ton
		},
		{
			key: 'salz' as InfoKey,
			icon: Snowflake,
			label: 'Salz',
			status: gs.saltLow ? 'Fast leer' : 'Füllstand OK',
			ton: (gs.saltLow ? 'warn' : 'ok') as Ton
		},
		{
			key: 'tuer' as InfoKey,
			icon: gs.doorOpen ? DoorOpen : DoorClosed,
			label: 'Tür',
			status: gs.doorOpen === null ? 'Unbekannt' : gs.doorOpen ? 'Offen' : 'Geschlossen',
			ton: (gs.doorOpen === null ? 'unbekannt' : gs.doorOpen ? 'warn' : 'ok') as Ton
		}
	]);

	let aktiv = $state<InfoKey | null>(null);
	let aktiveInfo = $derived(infos.find((i) => i.key === aktiv) ?? null);
	let iconBereich: HTMLElement | undefined;

	function umschalten(key: InfoKey) {
		aktiv = aktiv === key ? null : key;
	}

	function ausserhalb(e: MouseEvent) {
		if (aktiv && iconBereich && !iconBereich.contains(e.target as Node)) aktiv = null;
	}

	$effect(() => {
		if (!aktiv) return;
		const id = setTimeout(() => (aktiv = null), 3000);
		return () => clearTimeout(id);
	});

	// --- Synchronisierung -------------------------------------------------------------------

	async function sync() {
		try {
			const res = await fetch('/api/geschirrspueler', { cache: 'no-store' });
			if (!res.ok) return;
			gs = await res.json();
		} catch {
			// offline: letzten Zustand behalten
		}
	}

	$effect(() => {
		const id = setInterval(() => {
			if (!document.hidden) sync();
		}, 20_000);
		const onVisible = () => {
			if (!document.hidden) sync();
		};
		document.addEventListener('visibilitychange', onVisible);
		return () => {
			clearInterval(id);
			document.removeEventListener('visibilitychange', onVisible);
		};
	});
</script>

<svelte:window onclick={ausserhalb} />

<!-- Ohne Kartenrahmen, Überschrift und Pille wie bei Wärme/Verbrauch.
     Füllt den zugeteilten Platz der Seite (flex-[2_1_0%] wie zuvor). -->
<section class="relative flex min-h-0 flex-[2_1_0%] flex-col gap-3 px-1 py-2">
	<!-- Wellen-Hintergrund: läuft = bewegt, fertig = ruhiger Schimmer, sonst unsichtbar.
	     Die Maske blendet alle Kanten weich in den Seitenhintergrund aus. -->
	<div
		aria-hidden="true"
		class="wellen pointer-events-none absolute -inset-x-6 -inset-y-4 transition-opacity duration-1000 {laeuft
			? 'opacity-100'
			: fertig
				? 'opacity-30'
				: 'opacity-0'}"
		class:ruhig={!laeuft}
	>
		<div class="welle welle-fluss"></div>
        <div class="welle welle-a"></div>
        <div class="welle welle-b"></div>
        <div class="welle welle-puls"></div>
	</div>

	<!-- Kopfzeile -->
	<div class="relative z-10 flex items-center justify-between">
		<h2 class="text-xs font-light tracking-[0.22em] text-cream-300 uppercase">Geschirrspüler</h2>

		<button
			type="button"
			onclick={() => onDetails?.()}
			aria-label="Details zum Geschirrspüler öffnen"
			class="flex h-7 cursor-pointer touch-manipulation items-center rounded-full px-3 text-cream-300 transition-transform [-webkit-tap-highlight-color:transparent] active:scale-95"
			style="
				background-image: linear-gradient(145deg, #2d2e34 0%, #212227 100%);
				box-shadow:
					inset 0 1px 0 rgb(255 255 255 / 0.08),
					inset 0 0 0 1px rgb(255 255 255 / 0.03),
					0 2px 4px rgb(var(--shadow-rgb) / 0.5),
					0 6px 12px rgb(var(--shadow-rgb) / 0.4);
			"
		>
			<Ellipsis class="h-4 w-4 stroke-2" />
		</button>
	</div>

	<!-- Bild + Status: nimmt den Restplatz, Bild skaliert mit -->
	<div class="relative z-10 flex min-h-0 flex-1 items-center gap-4">
		<div class="relative flex h-24 w-24 shrink-0 items-center justify-center sm:h-28 sm:w-28">
			<img
				src={bild}
				alt=""
				class="relative z-10 h-full w-full object-contain transition-all duration-500 {laeuft
					? 'opacity-100 drop-shadow-[0_0_12px_rgba(42,157,184,0.28)]'
					: fertig
						? 'opacity-100'
						: 'opacity-55'}"
			/>
		</div>

		<div class="flex min-w-0 flex-1 flex-col gap-1.5">
			<div class="flex items-center gap-2">
				<span
					class="text-3xl leading-none font-bold tracking-tight transition-colors duration-500 {laeuft
						? 'text-teal-500'
						: fertig
							? 'text-cream-100'
							: 'text-cream-300/60'}"
				>
					{statusText}
				</span>
				{#if fertig}
					<CircleCheck class="h-5 w-5 stroke-2 text-teal-500" aria-label="Fertig" />
				{/if}
			</div>

			<p class="truncate text-sm text-cream-100">{detail}</p>

			<div class="truncate text-xs">
				{#if programm}
					<span class="font-semibold text-cream-100">{programm}</span>
					{#if laeuft || fertig}
						<span class="text-cream-300/70 tabular-nums"> · {prozent}%</span>
					{/if}
				{:else if laeuft || fertig}
					<span class="font-semibold text-cream-100/80 tabular-nums">{prozent}%</span>
				{:else}
					<span class="text-cream-300/50">Kein Programm gewählt</span>
				{/if}
			</div>

			<!-- Fortschritt: dünne Linie, nur während des Laufs -->
			<div
				class="h-[3px] w-full overflow-hidden rounded-full bg-cream-300/10 transition-opacity duration-500 {laeuft
					? 'opacity-100'
					: 'opacity-0'}"
				role="progressbar"
				aria-valuemin="0"
				aria-valuemax="100"
				aria-valuenow={prozent}
				aria-hidden={!laeuft}
			>
				<div
					class="h-full rounded-full bg-teal-500 transition-[width] duration-1000 ease-out"
					style:width="{prozent}%"
				></div>
			</div>
		</div>
	</div>

	<!-- Zustands-Icons -->
	<div class="relative z-10 flex shrink-0 items-center justify-end">
		<div class="relative flex gap-2" bind:this={iconBereich}>
			{#each infos as info (info.key)}
				{@const Icon = info.icon}
				<button
					type="button"
					onclick={() => umschalten(info.key)}
					aria-label="{info.label}: {info.status}"
					aria-expanded={aktiv === info.key}
					class="tile-paper flex h-8 w-8 items-center justify-center rounded-full border transition-all {aktiv ===
					info.key
						? 'scale-105 border-cream-300/50 bg-ink-800'
						: 'border-ink-700 hover:border-ink-600'}"
				>
					<Icon class="h-4 w-4 stroke-2 {TON_KLASSE[info.ton]}" />
				</button>
			{/each}

			{#if aktiveInfo}
				<div
					transition:fade={{ duration: 120 }}
					role="status"
					class="tile-paper absolute right-0 bottom-full z-20 mb-2 border border-ink-700 px-3 py-1.5 text-xs whitespace-nowrap"
				>
					<span class="font-bold text-cream-100">{aktiveInfo.label}:</span>
					<span class="ml-1 {TON_KLASSE[aktiveInfo.ton]}">{aktiveInfo.status}</span>
				</div>
			{/if}
		</div>
	</div>
</section>

<style>
	/* Weiche Ränder: der Schimmer läuft in alle Richtungen in den Hintergrund aus */
	.wellen {
		overflow: hidden;
		-webkit-mask-image: radial-gradient(ellipse 62% 60% at 50% 50%, #000 25%, transparent 100%);
		mask-image: radial-gradient(ellipse 62% 60% at 50% 50%, #000 25%, transparent 100%);
	}

	.welle {
        position: absolute;
        top: 0;
        bottom: 0;
        left: -50%;
        width: 200%;
        filter: blur(22px);
        will-change: transform;
    }

    /* Durchlaufendes Farbband: Teal → Blau → Orange → Amber → Teal.
    Start und Ende sind gleich, daher läuft die Schleife nahtlos. */
    .welle-fluss {
        left: 0;
        width: 100%;
        background-image: linear-gradient(
            90deg,
            rgb(var(--welle-teal) / 0.34) 0%,
            rgb(var(--welle-blue) / 0.36) 25%,
            rgb(var(--welle-orange) / 0.36) 50%,
            rgb(var(--welle-amber) / 0.22) 70%,
            rgb(var(--welle-teal) / 0.34) 100%
        );
        background-size: 200% 100%;
        -webkit-mask-image: linear-gradient(to bottom, transparent 8%, #000 38%, #000 62%, transparent 92%);
        mask-image: linear-gradient(to bottom, transparent 8%, #000 38%, #000 62%, transparent 92%);
        animation:
            welle-fliessen 14s linear infinite,
            welle-wogen 7s ease-in-out infinite alternate;
    }

    /* Teal links, Orange rechts: wie bei Verbrauch */
    .welle-a {
        background:
            radial-gradient(38% 70% at 28% 55%, rgb(var(--welle-teal) / 0.32), transparent 72%),
            radial-gradient(30% 55% at 76% 45%, rgb(var(--welle-orange) / 0.26), transparent 72%);
        animation: welle-drift 11s ease-in-out infinite alternate;
    }

    /* Gegenläufig, kühle und warme Lichter */
    .welle-b {
        background:
            radial-gradient(34% 60% at 40% 50%, rgb(var(--welle-cyan) / 0.16), transparent 72%),
            radial-gradient(28% 50% at 82% 60%, rgb(var(--welle-amber) / 0.16), transparent 72%),
            radial-gradient(26% 50% at 12% 45%, rgb(var(--welle-blue) / 0.22), transparent 72%);
        animation: welle-drift-rueck 15s ease-in-out infinite alternate;
    }

    /* Pulsieren in der Mitte */
    .welle-puls {
        left: -10%;
        width: 120%;
        background:
            radial-gradient(34% 50% at 42% 50%, rgb(var(--welle-teal) / 0.26), transparent 75%),
            radial-gradient(30% 46% at 62% 52%, rgb(var(--welle-orange) / 0.2), transparent 75%);
        animation: welle-atmen 5s ease-in-out infinite;
    }

    @keyframes welle-fliessen {
        from { background-position-x: 0%; }
        to { background-position-x: 200%; }
    }

    /* Auf und ab, dadurch wirkt das Farbband wie eine Welle */
    @keyframes welle-wogen {
        from { transform: translate3d(0, -7%, 0) scaleY(0.85); }
        to { transform: translate3d(0, 7%, 0) scaleY(1.2); }
    }

    @keyframes welle-drift {
        from { transform: translate3d(-14%, -5%, 0) scaleY(0.95); }
        to { transform: translate3d(14%, 6%, 0) scaleY(1.15); }
    }

    @keyframes welle-drift-rueck {
        from { transform: translate3d(12%, 6%, 0) scaleY(1.1); }
        to { transform: translate3d(-12%, -6%, 0) scaleY(0.9); }
    }

    @keyframes welle-atmen {
        0%, 100% { transform: scale(0.92); opacity: 0.45; }
        50% { transform: scale(1.12); opacity: 1; }
    }

    .ruhig .welle {
        animation-play-state: paused;
    }

	@media (prefers-reduced-motion: reduce) {
		.welle {
			animation: none;
		}
	}
</style>
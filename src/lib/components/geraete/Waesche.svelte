<!-- src/lib/components/geraete/Waesche.svelte -->
<script lang="ts">
	import { untrack } from 'svelte';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Timer from '@lucide/svelte/icons/timer';
	import Zap from '@lucide/svelte/icons/zap';

	type Status = {
		status: 'BEREIT' | 'LAEUFT' | 'FERTIG';
		startedAt: number | null;
		fertigAm: number | null;
		leistung: number | null; // Watt, aktuelle Leistung des Shelly
	};

	let {
		id,
		name,
		bild,
		initial,
		verbrauchMonat = null,
		verbrauchVormonat = null,
		onDetails
	}: {
		id: string;
		name: string;
		bild: string;
		initial: Status;
		verbrauchMonat?: number | null; // kWh
		verbrauchVormonat?: number | null; // kWh
		onDetails?: () => void; // später: BottomDrawer öffnen
	} = $props();

	let s = $state<Status>(untrack(() => initial));
	let jetzt = $state(Date.now());

	let laeuft = $derived(s.status === 'LAEUFT');
	let fertig = $derived(s.status === 'FERTIG');

	const zeit = (ms: number) =>
		new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

	const kwh = (v: number | null) => (v == null ? '–' : v.toFixed(1).replace('.', ','));

	// Unter 10 W eine Nachkommastelle (Standby-Werte), darüber ganze Watt
	const watt = (v: number | null | undefined) =>
		v == null ? '–' : v.toLocaleString('de-DE', { maximumFractionDigits: v < 10 ? 1 : 0 });

	const dauer = (ms: number) => {
		const min = Math.max(Math.floor(ms / 60000), 0);
		const h = Math.floor(min / 60);
		return h > 0 ? `${h} Std ${min % 60} Min` : `${min} Min`;
	};

	let leistungText = $derived(`${watt(s.leistung)} W`);

	// Laufzeit: live während des Laufs, danach Gesamtdauer (falls Start & Ende bekannt)
	let laufzeit = $derived.by(() => {
		if (laeuft && s.startedAt) return dauer(jetzt - s.startedAt);
		if (fertig && s.startedAt && s.fertigAm) return dauer(s.fertigAm - s.startedAt);
		return '';
	});

	let laufzeitLabel = $derived(laeuft ? 'Läuft seit' : fertig ? 'Lief' : 'Laufzeit');

	let statusText = $derived(laeuft ? 'Läuft' : fertig ? 'Fertig' : 'Bereit');
	let detail = $derived(
		laeuft && s.startedAt
			? `Gestartet um ${zeit(s.startedAt)} Uhr`
			: fertig && s.fertigAm
				? `Fertig seit ${zeit(s.fertigAm)} Uhr`
				: 'Keine aktive Zeit'
	);

	async function sync() {
		try {
			const res = await fetch('/api/waesche', { cache: 'no-store' });
			if (!res.ok) return;
			const all = await res.json();
			if (all[id]) s = all[id];
		} catch {
			// offline: letzten Zustand behalten
		}
	}

	$effect(() => {
		const tick = setInterval(() => (jetzt = Date.now()), 30_000);
		const poll = setInterval(() => {
			if (!document.hidden) sync();
		}, 15_000);
		const onVisible = () => {
			if (!document.hidden) {
				jetzt = Date.now();
				sync();
			}
		};
		document.addEventListener('visibilitychange', onVisible);
		return () => {
			clearInterval(tick);
			clearInterval(poll);
			document.removeEventListener('visibilitychange', onVisible);
		};
	});
</script>

<!-- Ohne Kartenrahmen, Überschrift und Pille wie bei Wärme/Verbrauch.
     Füllt den zugeteilten Platz der Seite (flex-[3_1_0%] wie zuvor). -->
<section class="relative flex min-h-0 flex-[3_1_0%] flex-col gap-3 px-1 py-2">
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
		<h2 class="text-xs font-light tracking-[0.22em] text-cream-300 uppercase">{name}</h2>

		<button
			type="button"
			onclick={() => onDetails?.()}
			aria-label="Details zu {name} öffnen"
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

			<!-- Laufzeit | Leistung -->
			<div class="flex items-center justify-between gap-3 text-xs">
				<div class="flex min-w-0 items-center gap-1.5 truncate">
					<Timer
						class="h-4 w-4 shrink-0 stroke-2 {laeuft ? 'text-teal-500' : 'text-cream-300/50'}"
					/>
					{#if laufzeit}
						<span class="text-cream-300/70">{laufzeitLabel}</span>
						<span class="font-semibold text-cream-100">{laufzeit}</span>
					{:else}
						<span class="text-cream-300/50">Nicht in Betrieb</span>
					{/if}
				</div>

				<div class="flex shrink-0 items-center gap-1 text-cream-300/70 tabular-nums">
					<Zap class="h-3.5 w-3.5 stroke-2 {laeuft ? 'text-teal-500' : 'text-cream-300/50'}" />
					{leistungText}
				</div>
			</div>
		</div>
	</div>

	<!-- Verbrauch: wie die Werte-Zeile bei Verbrauch, ohne Kachel -->
	<div class="relative z-10 grid shrink-0 grid-cols-2 divide-x divide-ink-800">
		<div class="px-3 text-center">
			<div class="text-xl leading-tight font-semibold text-cream-100 tabular-nums">
				{kwh(verbrauchMonat)}<span class="ml-1 text-sm font-light text-cream-300">kWh</span>
			</div>
			<div class="mt-0.5 text-xs font-light tracking-wide text-cream-300/70">Dieser Monat</div>
		</div>
		<div class="px-3 text-center">
			<div class="text-xl leading-tight font-semibold text-cream-100 tabular-nums">
				{kwh(verbrauchVormonat)}<span class="ml-1 text-sm font-light text-cream-300">kWh</span>
			</div>
			<div class="mt-0.5 text-xs font-light tracking-wide text-cream-300/70">Letzter Monat</div>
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
		-webkit-mask-image: linear-gradient(
			to bottom,
			transparent 8%,
			#000 38%,
			#000 62%,
			transparent 92%
		);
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
		from {
			background-position-x: 0%;
		}
		to {
			background-position-x: 200%;
		}
	}

	/* Auf und ab, dadurch wirkt das Farbband wie eine Welle */
	@keyframes welle-wogen {
		from {
			transform: translate3d(0, -7%, 0) scaleY(0.85);
		}
		to {
			transform: translate3d(0, 7%, 0) scaleY(1.2);
		}
	}

	@keyframes welle-drift {
		from {
			transform: translate3d(-14%, -5%, 0) scaleY(0.95);
		}
		to {
			transform: translate3d(14%, 6%, 0) scaleY(1.15);
		}
	}

	@keyframes welle-drift-rueck {
		from {
			transform: translate3d(12%, 6%, 0) scaleY(1.1);
		}
		to {
			transform: translate3d(-12%, -6%, 0) scaleY(0.9);
		}
	}

	@keyframes welle-atmen {
		0%,
		100% {
			transform: scale(0.92);
			opacity: 0.45;
		}
		50% {
			transform: scale(1.12);
			opacity: 1;
		}
	}

	/* Nicht laufend: Animation anhalten, spart Akku auf dem Wanddisplay */
	.ruhig .welle {
		animation-play-state: paused;
	}

	@media (prefers-reduced-motion: reduce) {
		.welle {
			animation: none;
		}
	}
</style>
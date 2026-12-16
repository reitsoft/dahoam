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
     Kompakt: nimmt nur die eigene Höhe, die Seite zentriert die Komponente in ihrer Zeile. -->
<section class="relative flex w-full flex-col gap-3 px-1 py-2">
	<!-- Wellen-Hintergrund: läuft = bewegt, fertig = ruhiger Schimmer, sonst unsichtbar.
	     Die Maske blendet alle Kanten weich in den Seitenhintergrund aus. -->
		<div
	aria-hidden="true"
	class="wellen pointer-events-none absolute -inset-x-6 -inset-y-10 transition-opacity duration-1000 {laeuft
		? 'opacity-100'
		: fertig
			? 'opacity-30'
			: 'opacity-0'}"
	class:ruhig={!laeuft}
	class:aus={!laeuft && !fertig}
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
	<div class="relative z-10 flex items-center gap-4">
		<div class="relative flex h-20 w-20 shrink-0 items-center justify-center sm:h-24 sm:w-24">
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
	/* Ein Blur und eine Maske pro Karte statt Blur an jeder Ebene */
	.wellen {
		overflow: hidden;
		contain: paint;
		filter: blur(16px);
		-webkit-mask-image: radial-gradient(ellipse 62% 60% at 50% 50%, #000 25%, transparent 100%);
		mask-image: radial-gradient(ellipse 62% 60% at 50% 50%, #000 25%, transparent 100%);
	}

	/* Bereit: nach dem Ausblenden komplett aus dem Rendering nehmen */
	.wellen.aus {
		visibility: hidden;
		transition:
			opacity 1s,
			visibility 0s linear 1s;
	}

	.welle {
		position: absolute;
		top: 0;
		bottom: 0;
		left: -50%;
		width: 200%;
		will-change: transform;
	}

	/* Farbband: zwei identische Kacheln, verschoben wird per translate (GPU).
	   Start und Ende der Kachel sind gleich, daher läuft die Schleife nahtlos.
	   translate und transform sind getrennte Eigenschaften und stören sich nicht. */
	.welle-fluss {
		left: 0;
		width: 200%;
		background-image: linear-gradient(
			90deg,
			rgb(var(--welle-teal) / 0.4) 0%,
			rgb(var(--welle-blue) / 0.42) 25%,
			rgb(var(--welle-orange) / 0.42) 50%,
			rgb(var(--welle-amber) / 0.26) 70%,
			rgb(var(--welle-teal) / 0.4) 100%
		);
		background-size: 50% 100%;
		background-repeat: repeat-x;
		-webkit-mask-image: linear-gradient(
			to bottom,
			transparent 8%,
			#000 38%,
			#000 62%,
			transparent 92%
		);
		mask-image: linear-gradient(to bottom, transparent 8%, #000 38%, #000 62%, transparent 92%);
		animation:
			welle-fliessen 6s linear infinite,
			welle-wogen 3.5s ease-in-out infinite alternate;
	}

	.welle-a {
		background:
			radial-gradient(38% 70% at 28% 55%, rgb(var(--welle-teal) / 0.34), transparent 72%),
			radial-gradient(30% 55% at 76% 45%, rgb(var(--welle-orange) / 0.28), transparent 72%);
		animation: welle-drift 5s ease-in-out infinite alternate;
	}

	.welle-b {
		background:
			radial-gradient(34% 60% at 40% 50%, rgb(var(--welle-cyan) / 0.18), transparent 72%),
			radial-gradient(28% 50% at 82% 60%, rgb(var(--welle-amber) / 0.18), transparent 72%),
			radial-gradient(26% 50% at 12% 45%, rgb(var(--welle-blue) / 0.24), transparent 72%);
		animation: welle-drift-rueck 6.5s ease-in-out infinite alternate;
	}

	.welle-puls {
		left: -10%;
		width: 120%;
		background:
			radial-gradient(34% 50% at 42% 50%, rgb(var(--welle-teal) / 0.28), transparent 75%),
			radial-gradient(30% 46% at 62% 52%, rgb(var(--welle-orange) / 0.22), transparent 75%);
		animation: welle-atmen 2.6s ease-in-out infinite;
	}

	/* Horizontal: genau eine Kachel (= 50 % der Elementbreite) */
	@keyframes welle-fliessen {
		from {
			translate: 0 0;
		}
		to {
			translate: -50% 0;
		}
	}

	@keyframes welle-wogen {
		from {
			transform: translate3d(0, -8%, 0) scaleY(0.85);
		}
		to {
			transform: translate3d(0, 8%, 0) scaleY(1.25);
		}
	}

	@keyframes welle-drift {
		from {
			transform: translate3d(-16%, -5%, 0) scaleY(0.95);
		}
		to {
			transform: translate3d(16%, 6%, 0) scaleY(1.15);
		}
	}

	@keyframes welle-drift-rueck {
		from {
			transform: translate3d(14%, 6%, 0) scaleY(1.1);
		}
		to {
			transform: translate3d(-14%, -6%, 0) scaleY(0.9);
		}
	}

	@keyframes welle-atmen {
		0%,
		100% {
			transform: scale(0.92);
			opacity: 0.45;
		}
		50% {
			transform: scale(1.14);
			opacity: 1;
		}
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
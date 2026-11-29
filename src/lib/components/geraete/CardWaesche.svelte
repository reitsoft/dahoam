<!-- src/lib/components/geraete/CardWaesche.svelte -->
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

<!-- Äußerer Rahmen: füllt den zugeteilten Platz, bei 'laeuft' rotierender Lauflichtrahmen -->
<div
	class="relative flex min-h-0 flex-[3_1_0%] flex-col overflow-hidden rounded-3xl p-px shadow-xl shadow-black/25 transition-colors duration-300 {laeuft
		? 'bg-teal-500/20'
		: fertig
			? 'bg-cream-100/15'
			: 'bg-navy-800'}"
>
	{#if laeuft}
		<div
			aria-hidden="true"
			class="border-spin pointer-events-none absolute -inset-full"
			style="background: conic-gradient(from 0deg, transparent 0deg, rgba(20, 184, 166, 0.15) 60deg, rgba(45, 212, 191, 0.95) 115deg, rgba(20, 184, 166, 0.25) 165deg, transparent 225deg, transparent 360deg);"
		></div>
	{/if}

	<!-- Statische innere Kartenfläche -->
	<article
		class="relative z-10 flex min-h-0 flex-1 flex-col gap-2 overflow-hidden rounded-[calc(1.5rem-1px)] bg-navy-900 p-3"
	>
		<!-- Bildzeile: nimmt den Restplatz, Bild skaliert mit der Zeilenhöhe -->
		<div class="flex min-h-0 flex-1 items-center gap-3.5">
			<div
				class="relative flex aspect-square h-full max-h-40 min-h-0 shrink-0 items-center justify-center"
			>
				<div
					aria-hidden="true"
					class="pointer-events-none absolute inset-1 rounded-full transition-opacity duration-500 {laeuft
						? 'glow-pulse opacity-100'
						: fertig
							? 'opacity-20'
							: 'opacity-0'}"
					style="background: radial-gradient(circle, rgba(20, 184, 166, 0.36) 0%, rgba(20, 184, 166, 0.14) 50%, transparent 75%); filter: blur(16px);"
				></div>

				<img
					src={bild}
					alt=""
					class="relative z-10 h-[90%] w-[90%] object-contain transition-all duration-300 {laeuft
						? 'scale-[1.02] opacity-100 drop-shadow-[0_0_10px_rgba(20,184,166,0.22)]'
						: fertig
							? 'opacity-100'
							: 'opacity-55'}"
				/>
			</div>

			<!-- Status & Infos -->
			<div class="flex min-w-0 flex-1 flex-col justify-between self-stretch py-0.5">
				<div class="flex items-center justify-between gap-2">
					<span class="truncate text-xs font-bold tracking-wider text-cream-100/55 uppercase">
						{name}
					</span>

					<!-- Platzhalter für den späteren BottomDrawer -->
					<button
						type="button"
						onclick={() => onDetails?.()}
						class="-mr-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-cream-100/55 transition-colors hover:bg-cream-100/10 hover:text-cream-100 focus-visible:outline-2 focus-visible:outline-teal-500"
						aria-label="Details zu {name} öffnen"
					>
						<Ellipsis class="h-5 w-5 stroke-2" />
					</button>
				</div>

				<div class="my-auto">
					<div class="flex items-center gap-2">
						<span
							class="text-2xl font-bold tracking-tight {laeuft
								? 'text-teal-400'
								: fertig
									? 'text-cream-100'
									: 'text-cream-100/45'}"
						>
							{statusText}
						</span>
						{#if fertig}
							<CircleCheck class="h-5 w-5 stroke-2 text-teal-400" aria-label="Fertig" />
						{/if}
					</div>
					<p class="mt-0.5 truncate text-xs text-cream-100/55">{detail}</p>
				</div>
			</div>
		</div>

		<!-- Laufzeit | Leistung -->
		<div class="flex shrink-0 items-center justify-between gap-3">
			<div class="flex min-w-0 items-center gap-1.5 truncate text-sm">
				<Timer
					class="h-4 w-4 shrink-0 stroke-2 {laeuft ? 'text-teal-400' : 'text-cream-100/40'}"
				/>
				{#if laufzeit}
					<span class="text-cream-100/55">{laufzeitLabel}</span>
					<span class="font-semibold text-cream-100">{laufzeit}</span>
				{:else}
					<span class="text-xs text-cream-100/35">Nicht in Betrieb</span>
				{/if}
			</div>

			<div class="flex shrink-0 items-center gap-1 text-xs text-cream-100/55 tabular-nums">
				<Zap class="h-3.5 w-3.5 stroke-2 {laeuft ? 'text-teal-400' : 'text-cream-100/40'}" />
				{leistungText}
			</div>
		</div>

		<!-- Verbrauch -->
		<div class="grid shrink-0 grid-cols-2 divide-x divide-cream-100/10 rounded-2xl bg-navy-950 py-1.5">
			<div class="px-3">
				<div class="text-lg leading-tight font-bold text-cream-100">
					{kwh(verbrauchMonat)}<span class="ml-1 text-xs font-medium text-cream-100/50">kWh</span>
				</div>
				<div class="text-xs text-cream-100/50">Dieser Monat</div>
			</div>
			<div class="px-3">
				<div class="text-lg leading-tight font-bold text-cream-100">
					{kwh(verbrauchVormonat)}<span class="ml-1 text-xs font-medium text-cream-100/50"
						>kWh</span
					>
				</div>
				<div class="text-xs text-cream-100/50">Letzter Monat</div>
			</div>
		</div>
	</article>
</div>

<style>
	@keyframes spinBorder {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes glowPulse {
		0%,
		100% {
			transform: scale(0.94);
			opacity: 0.4;
		}
		50% {
			transform: scale(1.11);
			opacity: 0.82;
		}
	}

	.border-spin {
		animation: spinBorder 6s linear infinite;
	}

	.glow-pulse {
		animation: glowPulse 3.2s ease-in-out infinite;
	}

	@media (prefers-reduced-motion: reduce) {
		.border-spin,
		.glow-pulse {
			animation: none;
		}
	}
</style>
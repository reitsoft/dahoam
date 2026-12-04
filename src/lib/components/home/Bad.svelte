<!-- $lib/components/home/Bad.svelte -->
<script lang="ts">
	import { untrack } from 'svelte';
	import Droplets from '@lucide/svelte/icons/droplets';
	import Fan from '@lucide/svelte/icons/fan';
	import Power from '@lucide/svelte/icons/power';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Thermometer from '@lucide/svelte/icons/thermometer';
	import BatteryFull from '@lucide/svelte/icons/battery-full';
	import BatteryLow from '@lucide/svelte/icons/battery-low';
	import { sensorStore } from '$lib/stores/sensors.sse.svelte';
	import bgBad from '$lib/assets/bg_bad_1.png';

	type Modus = 'AUTO' | 'TIMER' | 'AUS';

	type LuefterStatus = {
		modus: Modus;
		laeuft: boolean;
		timerEndsAt: number | null;
	};

	let { initial }: { initial: LuefterStatus } = $props();

	// Der Server ist die einzige Quelle der Wahrheit, die Ansicht zeigt nur seinen Zustand
	let status = $state<LuefterStatus>(untrack(() => initial));
	let bad = $derived(sensorStore.get('bad'));
	let busy = $state(false);
	let fehler = $state('');
	let jetzt = $state(Date.now());

	let restMinuten = $derived(
		status.timerEndsAt ? Math.max(Math.ceil((status.timerEndsAt - jetzt) / 60000), 0) : 0
	);

	// Batterie
	let batteryLow = $derived(bad?.batteryPercent != null && bad.batteryPercent <= 10);

	// Subtiles Signal bei hoher Luftfeuchtigkeit
	let feuchteHoch = $derived(bad?.humidity != null && bad.humidity >= 65);

	let showBatteryTooltip = $state(false);
	let hideTimeout: ReturnType<typeof setTimeout> | undefined;

	function showTooltip() {
		showBatteryTooltip = true;
		clearTimeout(hideTimeout);
		hideTimeout = setTimeout(() => {
			showBatteryTooltip = false;
		}, 5000);
	}

	function hideTooltip() {
		showBatteryTooltip = false;
		clearTimeout(hideTimeout);
	}

	async function sync() {
		if (busy) return;
		try {
			const res = await fetch('/api/luefter', { cache: 'no-store' });
			if (!res.ok) return;
			status = await res.json();
		} catch {
			// offline: letzten Zustand behalten
		}
	}

	async function setLuefterModus(modus: Modus) {
		// Erneutes Tippen auf "10 Min" startet den Timer neu, bei AUTO/AUS ist es ein No-op
		if (busy || (status.modus === modus && modus !== 'TIMER')) return;
		busy = true;
		fehler = '';
		try {
			const res = await fetch('/api/luefter', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ modus })
			});
			if (!res.ok) throw new Error(String(res.status));
			status = await res.json();
			// Der Shelly meldet den neuen Schaltzustand kurz danach
			setTimeout(sync, 1500);
		} catch {
			fehler = 'Lüfter konnte nicht umgestellt werden.';
		} finally {
			busy = false;
		}
	}

	// Uhr für die Restlaufzeit
	$effect(() => {
		const id = setInterval(() => {
			jetzt = Date.now();
		}, 5000);
		return () => clearInterval(id);
	});

	// Zustand regelmäßig und beim Zurückkehren in die App abgleichen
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

	// Timer abgelaufen: Server fragen, der inzwischen wieder auf AUTO steht
	$effect(() => {
		if (status.modus === 'TIMER' && status.timerEndsAt && jetzt > status.timerEndsAt + 1000) {
			sync();
		}
	});
</script>

<!-- Bad: nutzt die volle Höhe; Bild erstreckt sich bis unten, Kopfzeile oben, Werte & Lüfter im unteren Drittel -->
<div class="relative flex h-full min-h-full w-full flex-1 flex-col justify-between pb-4">
	<!-- Bild bis nach unten gestreckt, oben und unten weich maskiert -->
	<div
            class="bad-bild-huelle pointer-events-none absolute -inset-x-4 top-12 bottom-20 bottom-0 z-0 overflow-hidden"
            aria-hidden="true"
        >
            <img
                src={bgBad}
                alt=""
                class="bad-ausschnitt h-full w-full object-cover opacity-85"
            />
        </div>

	<!-- Kopfzeile: Titel, Status und Batterie bleiben oben -->
	<header class="relative z-10 flex shrink-0 items-center justify-between px-1 pt-1">
		<h2 class="text-xs font-light tracking-[0.22em] text-cream-300 uppercase">Bad</h2>

		<div class="flex items-center gap-2.5">
			<!-- <div
				class="flex h-7 items-center gap-2 rounded-full px-3 text-[11px] font-medium tracking-wide uppercase tabular-nums"
				style="
					background-image: linear-gradient(145deg, #2d2e34 0%, #212227 100%);
					box-shadow:
						inset 0 1px 0 rgb(255 255 255 / 0.08),
						inset 0 0 0 1px {status.laeuft ? 'rgb(42 157 184 / 0.55)' : 'rgb(255 255 255 / 0.03)'},
						0 2px 4px rgb(var(--shadow-rgb) / 0.5),
						0 6px 12px rgb(var(--shadow-rgb) / 0.4);
				"
			>
				<Fan
					class="h-3.5 w-3.5 shrink-0 {status.laeuft
						? 'animate-spin text-teal-500'
						: 'text-cream-300/50'}"
					style={status.laeuft ? 'animation-duration: 1.4s;' : ''}
				/>
				<span class={status.laeuft ? 'text-teal-500' : 'text-cream-300/70'}>
					{status.laeuft ? 'Läuft' : 'Ruht'}
				</span>
			</div> -->

			{#if bad?.batteryPercent != null}
				<div class="relative">
					<button
						type="button"
						onclick={showTooltip}
						onmouseenter={showTooltip}
						onmouseleave={hideTooltip}
						class="flex h-7 cursor-pointer items-center justify-center rounded-full px-2.5 transition-transform [-webkit-tap-highlight-color:transparent] active:scale-95"
						style="
							background-image: linear-gradient(145deg, #2d2e34 0%, #212227 100%);
							box-shadow:
								inset 0 1px 0 rgb(255 255 255 / 0.08),
								inset 0 0 0 1px {batteryLow ? 'rgb(226 103 47 / 0.5)' : 'rgb(255 255 255 / 0.03)'},
								0 2px 4px rgb(var(--shadow-rgb) / 0.5),
								0 6px 12px rgb(var(--shadow-rgb) / 0.4);
						"
						aria-label="Batteriestand {bad.batteryPercent}%"
					>
						{#if batteryLow}
							<BatteryLow class="h-4 w-5 stroke-[1.75] text-orange-500" />
						{:else}
							<BatteryFull class="h-4 w-5 stroke-[1.75] text-cream-300/70" />
						{/if}
					</button>

					{#if showBatteryTooltip}
						<div
							class="absolute top-full right-0 z-20 mt-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-cream-100 tabular-nums"
							style="
								background-image: linear-gradient(145deg, #2d2e34 0%, #212227 100%);
								box-shadow:
									inset 0 1px 0 rgb(255 255 255 / 0.1),
									inset 0 0 0 1px rgb(255 255 255 / 0.05),
									0 4px 10px rgb(var(--shadow-rgb) / 0.55);
							"
						>
							{bad.batteryPercent}%
						</div>
					{/if}
				</div>
			{/if}
		</div>
	</header>

	<!-- Unteres Drittel: Temperatur & Feuchtigkeit (vertikal) + Lüfter-Steuerung im Glas-Stil -->
	<section class="relative z-10 mt-auto flex w-full flex-col gap-5 pt-[28vh]">
		<div class="sensor-glass grid w-full grid-cols-2 overflow-hidden rounded-2xl">

    <!-- Temperatur -->
    <div class="flex flex-col items-center justify-center gap-2.5 px-3 py-5 text-center">
        <Thermometer class="h-9 w-9 stroke-[1.25] text-cream-300/70" />

        <div class="text-3xl leading-none font-bold text-cream-100 tabular-nums">
            {#if bad?.temperature != null}
                {bad.temperature.toFixed(1)}
                <span class="ml-1 align-top text-xs font-light text-cream-300">°C</span>
            {:else}
                –
            {/if}
        </div>

        <div class="text-xs font-medium text-cream-300/70">Temperatur</div>
    </div>

    <!-- Feuchtigkeit -->
    <div class="sensor-divider flex flex-col items-center justify-center gap-2.5 px-3 py-5 text-center">
        <Droplets
            class="h-9 w-9 stroke-[1.25] transition-colors {feuchteHoch
                ? 'text-teal-400'
                : 'text-cream-300/70'}"
        />

        <div class="text-3xl leading-none font-bold text-cream-100 tabular-nums">
            {#if bad?.humidity != null}
                {Math.round(bad.humidity)}
                <span class="ml-1 align-top text-xs font-light text-cream-300">%</span>
            {:else}
                –
            {/if}
        </div>

        <div class="text-xs font-medium text-cream-300/70">Feuchtigkeit</div>
    </div>

</div>

		<!-- Lüfter Segmented Control im Glas-Stil mit Bühne & Knob-Optik -->
		<div class="buehne relative isolate pt-2">
			<div
				role="radiogroup"
				aria-label="Lüfter-Modus auswählen"
				class="glas relative flex h-15 w-full items-center justify-between gap-1 rounded-full p-1.5"
			>
				<!-- Auto -->
				<button
			type="button"
			role="radio"
			aria-checked={status.modus === 'AUTO'}
			disabled={busy}
			onclick={() => setLuefterModus('AUTO')}
			class="flex h-12 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full transition-[transform,color] [-webkit-tap-highlight-color:transparent] active:scale-95 disabled:opacity-60 {status.modus ===
			'AUTO'
				? status.laeuft
					? 'tuer-knopf font-bold text-emerald-400'
					: 'tuer-knopf font-bold text-cream-100'
				: 'text-cream-100/70 hover:text-cream-100'}"
		>
			<Sparkles class="h-5 w-5 stroke-2 {status.modus === 'AUTO' ? 'animate-pulse' : ''}" />
			<span class="text-[11px] tracking-wide uppercase">Auto</span>
		</button>

				<!-- Ein (10 Min) -->
				<button
					type="button"
					role="radio"
					aria-checked={status.modus === 'TIMER'}
					disabled={busy}
					onclick={() => setLuefterModus('TIMER')}
					class="flex h-12 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full transition-[transform,color] [-webkit-tap-highlight-color:transparent] active:scale-95 disabled:opacity-60 {status.modus ===
					'TIMER'
						? 'tuer-knopf font-bold'
						: 'text-cream-100/70 hover:text-cream-100'}"
				>
					<Fan
						class="h-5 w-5 stroke-2 {status.modus === 'TIMER' ? 'animate-spin' : ''}"
						style={status.modus === 'TIMER' ? 'animation-duration: 1.4s;' : ''}
					/>
					<span class="text-[11px] tracking-wide tabular-nums uppercase">
						{status.modus === 'TIMER' ? `${restMinuten} Min` : '10 Min'}
					</span>
				</button>

				<!-- Aus -->
				<button
					type="button"
					role="radio"
					aria-checked={status.modus === 'AUS'}
					disabled={busy}
					onclick={() => setLuefterModus('AUS')}
					class="flex h-12 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full transition-[transform,color] [-webkit-tap-highlight-color:transparent] active:scale-95 disabled:opacity-60 {status.modus ===
					'AUS'
						? 'tuer-knopf font-bold text-red-400'
						: 'text-cream-100/70 hover:text-cream-100'}"
				>
					<Power class="h-5 w-5 stroke-2" />
					<span class="text-[11px] tracking-wide uppercase">Aus</span>
				</button>
			</div>
		</div>

		{#if fehler}
			<p class="px-1 text-xs text-orange-500">{fehler}</p>
		{/if}
	</section>
</div>

<style>
	/* Bildausschnitt */
.bad-ausschnitt {
    object-position: 55% 32%;
}

/* Weiche Maskierung an allen vier Seiten */
.bad-bild-huelle {
    isolation: isolate;
    transform: translateY(-1px);
    padding-top: 1px;

    -webkit-mask-image:
        linear-gradient(
            to bottom,
            transparent 0%,
            #000 35%,
            #000 85%,
            transparent 100%
        ),
        linear-gradient(
            to right,
            transparent 0%,
            #000 35%,
            #000 82%,
            transparent 100%
        );

    -webkit-mask-composite: source-in;

    mask-image:
        linear-gradient(
            to bottom,
            transparent 0%,
            #000 45%,
            #000 75%,
            transparent 100%
        ),
        linear-gradient(
            to right,
            transparent 0%,
            #000 25%,
            #000 75%,
            transparent 100%
        );

    mask-composite: intersect;
    
}

	/* Bühne: weicher Farbverlauf hinter dem Glas-Element */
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

	/* Aktiver Button / Knob: eloxiertes Aluminium, fast schwarz */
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

    .sensor-glass {
    background: rgb(255 255 255 / 0.07);

    border: 1px solid rgb(255 255 255 / 0.14);

    backdrop-filter: blur(18px) saturate(140%);
    -webkit-backdrop-filter: blur(18px) saturate(140%);

    box-shadow:
        inset 0 1px 0 rgb(255 255 255 / 0.16),
        0 8px 24px rgb(0 0 0 / 0.16);
}

.sensor-divider {
    border-left: 1px solid rgb(255 255 255 / 0.12);
}
</style>
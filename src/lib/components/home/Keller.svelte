<!-- $lib/components/home/Keller.svelte -->
<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import BatteryFull from '@lucide/svelte/icons/battery-full';
	import BatteryLow from '@lucide/svelte/icons/battery-low';
	import Check from '@lucide/svelte/icons/check';
	import Droplets from '@lucide/svelte/icons/droplets';
	import QuestionMark from '@lucide/svelte/icons/question-mark';
	import Thermometer from '@lucide/svelte/icons/thermometer';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';

	import { lueftungsCheck } from '$lib/utilities/taupunkt';
	import { createWeatherStore } from '$lib/stores/weather.svelte';
	import { sensorStore } from '$lib/stores/sensors.sse.svelte';
	import bgKeller from '$lib/assets/bg_bad_1.png'; // Platzhalter, später durch ein Kellerbild ersetzen

	const weatherStore = createWeatherStore();

	let keller = $derived(sensorStore.get('keller'));

	let aussen = $derived({
		temp: weatherStore.data?.temperature ?? null,
		feuchtigkeit: weatherStore.data?.humidity ?? null
	});

	// null = unvollständige oder ungültige Daten -> nie "grün" anzeigen
	let lueften = $derived(
		aussen.temp != null &&
			aussen.feuchtigkeit != null &&
			keller?.temperature != null &&
			keller?.humidity != null
			? lueftungsCheck({
					aussenTempC: aussen.temp,
					aussenFeuchte: aussen.feuchtigkeit,
					kellerTempC: keller.temperature,
					kellerFeuchte: keller.humidity
				})
			: null
	);

	let batteryLow = $derived(keller?.batteryPercent != null && keller.batteryPercent <= 10);

	// Subtiles Signal bei hoher Luftfeuchtigkeit
	let feuchteHoch = $derived(keller?.humidity != null && keller.humidity >= 65);

	// Darstellung je Status (Badge in der Kopfzeile + Bewertungsbox im Drawer)
	const badge = $derived.by(() => {
		switch (lueften?.status) {
			case 'ok':
				return {
					label: 'Lüften OK',
					titel: 'Außenluft trocknet den Keller',
					text: 'Die Außenluft enthält weniger Wasserdampf als die Kellerluft und kondensiert nicht an der Wand.',
					klasse: 'text-teal-500',
					icon: Check,
					pulse: false
				};
			case 'kondensation':
				return {
					label: 'Nicht lüften!',
					titel: 'Kondensation an der Wand',
					text: 'Der Taupunkt der Außenluft liegt zu nah an der Kellertemperatur. Der Wasserdampf kann an der Wand kondensieren.',
					klasse: 'text-orange-500',
					icon: TriangleAlert,
					pulse: true
				};
			case 'befeuchtend':
				return {
					label: 'Lüften bringt nichts',
					titel: 'Außenluft ist zu feucht',
					text: 'Die Außenluft enthält nicht deutlich weniger Wasserdampf als die Kellerluft. Der Keller wird eher feuchter als trockener.',
					klasse: 'text-orange-500',
					icon: TriangleAlert,
					pulse: true
				};
			default:
				return {
					label: 'Keine Daten',
					titel: 'Keine Bewertung möglich',
					text: 'Es fehlen gültige Außen- oder Kellerwerte.',
					klasse: 'text-cream-300/60',
					icon: QuestionMark,
					pulse: false
				};
		}
	});

	// ---------------------------------------------------------------------
	// Detail-Werte für den Drawer
	// ---------------------------------------------------------------------

	function fmt(v: number | null | undefined, einheit: string, stellen = 1): string {
		if (v == null || !Number.isFinite(v)) return '–';
		return `${v.toFixed(stellen)} ${einheit}`.replace('-', '−');
	}

	interface Wert {
		label: string;
		wert: string;
		hinweis?: string;
		warn?: boolean;
	}

	interface Gruppe {
		titel: string;
		spalten: 'grid-cols-2' | 'grid-cols-3';
		werte: Wert[];
	}

	let gruppen = $derived<Gruppe[]>([
		{
			titel: 'Außenluft',
			spalten: 'grid-cols-3',
			werte: [
				{ label: 'Temperatur', wert: fmt(aussen.temp, '°C') },
				{ label: 'Rel. Feuchte', wert: fmt(aussen.feuchtigkeit, '%', 0) },
				{ label: 'Taupunkt', wert: fmt(lueften?.tpAussenC, '°C') }
			]
		},
		{
			titel: 'Kellerluft',
			spalten: 'grid-cols-3',
			werte: [
				{ label: 'Temperatur', wert: fmt(keller?.temperature, '°C') },
				{ label: 'Rel. Feuchte', wert: fmt(keller?.humidity, '%', 0) },
				{ label: 'Taupunkt', wert: fmt(lueften?.tpKellerC, '°C') }
			]
		},
		{
			titel: 'Bilanz',
			spalten: 'grid-cols-2',
			werte: [
				{
					label: 'Wandabstand',
					wert: fmt(lueften?.abstandK, 'K'),
					hinweis: `Kellertemp. − Taupunkt außen, mind. ${fmt(lueften?.sicherheitsabstandK, 'K', 0)}`,
					warn: lueften != null && lueften.abstandK < lueften.sicherheitsabstandK
				},
				{
					label: 'Taupunkt-Gewinn',
					wert: fmt(lueften?.gewinnK, 'K'),
					hinweis: `Taupunkt Keller − außen, mind. ${fmt(lueften?.mindestGewinnK, 'K', 0)}`,
					warn: lueften != null && lueften.gewinnK < lueften.mindestGewinnK
				}
			]
		}
	]);

	// ---------------------------------------------------------------------
	// Batterie-Tooltip
	// ---------------------------------------------------------------------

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

	onDestroy(() => clearTimeout(hideTimeout));

	// ---------------------------------------------------------------------
	// Drawer: öffnen, schließen, Wischgeste
	// ---------------------------------------------------------------------

	let offen = $state(false);
	let dragY = $state(0);
	let dragging = $state(false);
	let startY = 0;
	let startZeit = 0;

	let badgeBtn = $state<HTMLButtonElement>();
	let schliessenBtn = $state<HTMLButtonElement>();

	/** Hängt das Element an <body>, damit `fixed` nicht vom Layout (Transform beim Tab-Wechsel) beeinflusst wird. */
	function portal(node: HTMLElement) {
		document.body.appendChild(node);
		return {
			destroy() {
				node.remove();
			}
		};
	}

	async function oeffnen() {
		offen = true;
		dragY = 0;
		await tick();
		schliessenBtn?.focus();
	}

	function schliessen() {
		offen = false;
		dragY = 0;
		badgeBtn?.focus();
	}

	function dragStart(e: PointerEvent) {
		dragging = true;
		startY = e.clientY;
		startZeit = e.timeStamp;
		dragY = 0;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}

	function dragMove(e: PointerEvent) {
		if (!dragging) return;
		dragY = Math.max(0, e.clientY - startY);
	}

	function dragEnde(e: PointerEvent) {
		if (!dragging) return;
		dragging = false;
		const geschwindigkeit = dragY / Math.max(e.timeStamp - startZeit, 1); // px/ms
		if (dragY > 100 || geschwindigkeit > 0.6) {
			schliessen();
		} else {
			dragY = 0;
		}
	}

	// Hintergrund nicht mitscrollen lassen, solange der Drawer offen ist
	$effect(() => {
		if (!offen) return;
		const vorher = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.body.style.overflow = vorher;
		};
	});
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && offen && schliessen()} />

<!-- Keller: nutzt die volle Höhe; Bild erstreckt sich bis unten, Kopfzeile oben, Werte im unteren Drittel -->
<div class="relative flex h-full min-h-full w-full flex-1 flex-col justify-between pb-4">
	<!-- Bild bis nach unten gestreckt, an allen Seiten weich maskiert -->
	<div
		class="keller-bild-huelle pointer-events-none absolute -inset-x-4 top-12 bottom-0 z-0 overflow-hidden"
		aria-hidden="true"
	>
		<img src={bgKeller} alt="" class="keller-ausschnitt h-full w-full object-cover opacity-85" />
	</div>

	<!-- Kopfzeile: Titel links, Batterie rechts -->
	<header
		class="relative z-10 flex shrink-0 items-center justify-between px-1 pt-1"
	>
		<h2 class="text-xs font-light tracking-[0.22em] text-cream-300 uppercase">Keller</h2>

		{#if keller?.batteryPercent != null}
			<div class="relative justify-self-end">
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
					aria-label="Batteriestand {keller.batteryPercent}%"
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
						{keller.batteryPercent}%
					</div>
				{/if}
			</div>
		{/if}
	</header>

	<!-- Unteres Drittel: Temperatur & Feuchtigkeit im Glas-Stil -->
	<section class="relative z-20 mt-auto flex w-full flex-col gap-5 pt-[28vh]">
		<div class="sensor-glass grid w-full grid-cols-2 overflow-hidden rounded-2xl">
			<!-- Temperatur -->
			<div class="flex flex-col items-center justify-center gap-2.5 px-3 py-5 text-center">
				<Thermometer class="h-9 w-9 stroke-[1.25] text-cream-300/70" />

				<div class="text-3xl leading-none font-bold text-cream-100 tabular-nums">
					{#if keller?.temperature != null}
						{keller.temperature.toFixed(1)}<span
							class="ml-1 align-top text-xs font-light text-cream-300">°C</span
						>
					{:else}
						–
					{/if}
				</div>

				<div class="text-xs font-medium text-cream-300/70">Temperatur</div>
			</div>

			<!-- Feuchtigkeit -->
			<div
				class="sensor-divider flex flex-col items-center justify-center gap-2.5 px-3 py-5 text-center"
			>
				<Droplets
					class="h-9 w-9 stroke-[1.25] transition-colors {feuchteHoch
						? 'text-teal-400'
						: 'text-cream-300/70'}"
				/>

				<div class="text-3xl leading-none font-bold text-cream-100 tabular-nums">
					{#if keller?.humidity != null}
						{Math.round(keller.humidity)}<span
							class="ml-1 align-top text-xs font-light text-cream-300">%</span
						>
					{:else}
						–
					{/if}
				</div>

				<div class="text-xs font-medium text-cream-300/70">Feuchtigkeit</div>
			</div>
		</div>

		<!-- Lüftungs-Status auf der Glas-Spur der Bad-Steuerung, nur Icon und Text ohne Knopf-Optik.
		     Textfarbe zeigt den Zustand, Tippen auf die Spur öffnet das Taupunkt-Drawer. -->
		<div class="buehne relative isolate pt-2">
			<div class="glas relative flex h-15 w-full items-center rounded-full p-1.5">
				<button
					type="button"
					bind:this={badgeBtn}
					onclick={oeffnen}
					aria-haspopup="dialog"
					aria-expanded={offen}
					class="flex h-12 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full font-bold transition-opacity [-webkit-tap-highlight-color:transparent] active:opacity-70 {badge.klasse}"
					title={lueften
						? `Taupunkt außen ${lueften.tpAussenC.toFixed(1)} °C · Keller ${lueften.tpKellerC.toFixed(1)} °C · Wandabstand ${lueften.abstandK.toFixed(1)} K`
						: undefined}
				>
					<badge.icon class="h-5 w-5 stroke-2 {badge.pulse ? 'animate-pulse' : ''}" />
					<span class="text-[11px] tracking-wide uppercase">{badge.label}</span>
				</button>
			</div>
		</div>
	</section>
</div>

<!-- Bottom-Drawer mit der Taupunkt-Analyse (an <body> gehängt) -->
<div use:portal>
	<!-- Hintergrund: abgedunkelt und leicht verwischt, Tippen schließt -->
	<button
		type="button"
		tabindex="-1"
		aria-label="Schließen"
		onclick={schliessen}
		class="fixed inset-0 z-[60] bg-ink-950/75 backdrop-blur-sm transition-opacity duration-300 {offen
			? 'opacity-100'
			: 'pointer-events-none opacity-0'}"
	></button>

	<!-- Blatt: erhabene dunkle Fläche wie die übrigen Karten, Lichtkante oben -->
	<div
		role="dialog"
		aria-modal="true"
		aria-label="Taupunkt-Analyse"
		aria-hidden={!offen}
		inert={!offen}
		style:transform={offen ? `translateY(${dragY}px)` : 'translateY(100%)'}
		class="drawer-blatt fixed inset-x-0 bottom-0 z-[70] flex max-h-[85dvh] flex-col rounded-t-3xl {dragging
			? ''
			: 'transition-transform duration-300 ease-out'}"
	>
		<!-- Griff + Titel: hier wird gewischt -->
		<div
			role="presentation"
			class="shrink-0 cursor-grab touch-none px-5 pt-3 pb-2 select-none active:cursor-grabbing"
			onpointerdown={dragStart}
			onpointermove={dragMove}
			onpointerup={dragEnde}
			onpointercancel={dragEnde}
		>
			<div class="mx-auto mb-4 h-1.5 w-10 rounded-full bg-cream-300/25"></div>
			<h2 class="text-xs font-light tracking-[0.22em] text-cream-300 uppercase">
				Taupunkt-Analyse
			</h2>
		</div>

		<!-- Inhalt (scrollbar, falls zu hoch) -->
		<div
			class="flex flex-col gap-5 overflow-y-auto overscroll-contain px-5 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
		>
			<!-- Bewertung -->
			<div class="vertieft flex items-start gap-3 rounded-2xl px-4 py-3 {badge.klasse}">
				<badge.icon
					class="mt-0.5 h-5 w-5 shrink-0 stroke-2 {badge.pulse ? 'animate-pulse' : ''}"
				/>
				<div>
					<div class="text-sm font-bold">{badge.titel}</div>
					<p class="mt-0.5 text-xs leading-snug text-cream-300/75">{badge.text}</p>
				</div>
			</div>

			{#each gruppen as gruppe (gruppe.titel)}
				<section>
					<h3 class="mb-2 px-1 text-[10px] font-light tracking-[0.22em] text-cream-300/60 uppercase">
						{gruppe.titel}
					</h3>
					<dl class="grid gap-2.5 {gruppe.spalten}">
						{#each gruppe.werte as { label, wert, hinweis, warn } (label)}
							<div class="vertieft rounded-2xl px-3 py-2.5">
								<dt class="text-xs text-cream-300/70">{label}</dt>
								<dd
									class="text-lg font-bold tabular-nums {warn
										? 'text-orange-500'
										: 'text-cream-100'}"
								>
									{wert}
								</dd>
								{#if hinweis}
									<div class="mt-0.5 text-[10px] leading-snug text-cream-300/55">{hinweis}</div>
								{/if}
							</div>
						{/each}
					</dl>
				</section>
			{/each}

			<!-- Schließen: gleicher Knopf-Stil wie die übrigen Aktionen -->
			<button
				type="button"
				bind:this={schliessenBtn}
				onclick={schliessen}
				class="flex h-10 w-full cursor-pointer items-center justify-center rounded-full text-[11px] font-medium tracking-wide text-cream-100/80 uppercase transition-transform [-webkit-tap-highlight-color:transparent] active:scale-95"
				style="
					background-image: linear-gradient(145deg, #2d2e34 0%, #212227 100%);
					box-shadow:
						inset 0 1px 0 rgb(255 255 255 / 0.08),
						inset 0 0 0 1px rgb(255 255 255 / 0.03),
						0 2px 4px rgb(var(--shadow-rgb) / 0.5),
						0 6px 12px rgb(var(--shadow-rgb) / 0.4);
				"
			>
				Schließen
			</button>
		</div>
	</div>
</div>

<style>
	/* Bildausschnitt */
	.keller-ausschnitt {
		object-position: 55% 32%;
	}

	/* Weiche Maskierung an allen vier Seiten */
	.keller-bild-huelle {
		isolation: isolate;
		transform: translateY(-1px);
		padding-top: 1px;

		-webkit-mask-image:
			linear-gradient(to bottom, transparent 0%, #000 45%, #000 75%, transparent 100%),
			linear-gradient(to right, transparent 0%, #000 25%, #000 75%, transparent 100%);
		-webkit-mask-composite: source-in;

		mask-image:
			linear-gradient(to bottom, transparent 0%, #000 45%, #000 75%, transparent 100%),
			linear-gradient(to right, transparent 0%, #000 25%, #000 75%, transparent 100%);
		mask-composite: intersect;
	}

	/* Glas-Box für Temperatur und Feuchtigkeit */
	.sensor-glass {
		background: rgba(124, 124, 124, 0.05);
		border: 1px solid rgb(255 255 255 / 0.14);
		-webkit-backdrop-filter: blur(18px) saturate(150%);
		backdrop-filter: blur(18px) saturate(150%);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.16),
			0 8px 24px rgb(0 0 0 / 0.16);
	}

	.sensor-divider {
		border-left: 1px solid rgb(255 255 255 / 0.12);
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

	/* Drawer-Blatt: erhabene dunkle Fläche, Lichtkante oben, Schatten nach oben */
	.drawer-blatt {
		background-image: linear-gradient(180deg, #2d2e34 0%, #212227 100%);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.1),
			inset 0 0 0 1px rgb(255 255 255 / 0.03),
			0 -12px 40px rgb(var(--shadow-rgb) / 0.6);
	}

	/* Eingelassene Fläche für Bewertung und Werte */
	.vertieft {
		background-color: rgb(0 0 0 / 0.22);
		box-shadow:
			inset 0 2px 5px rgb(0 0 0 / 0.45),
			inset 0 0 0 1px rgb(255 255 255 / 0.03),
			0 1px 0 rgb(255 255 255 / 0.06);
	}
</style>
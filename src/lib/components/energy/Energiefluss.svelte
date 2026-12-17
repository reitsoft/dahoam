<!-- src/lib/components/energy/Energiefluss.svelte -->
<script lang="ts">
	import type { ChartData, ChartOptions } from 'chart.js';
	import { Chart as SvelteChart } from 'svelte-chartjs';
	import { Chart as ChartJS, Tooltip } from 'chart.js';
	import { SankeyController, Flow } from 'chartjs-chart-sankey';

	ChartJS.register(SankeyController, Flow, Tooltip);

	// Baseline-Werte (noch Dummy-Daten)
	const PV_ERZEUGT = 3200;
	const NETZBEZUG = 1110;
	const EINSPEISUNG = 900;
	const BATTERIE_LADUNG = 635;
	const BATTERIE_VERLUST = 35; // Umwandlungsverluste beim Laden/Entladen
	const BATTERIE_ENTLADUNG = BATTERIE_LADUNG - BATTERIE_VERLUST; // 600

	// Reiner Direktverbrauch aus PV im Haus (ohne Speicher und ohne Einspeisung)
	const PV_AN_GEBAEUDE = PV_ERZEUGT - BATTERIE_LADUNG - EINSPEISUNG; // 1665

	// Gesamter Zufluss und Verbrauch im Haus
	const VERBRAUCH_HAUS = PV_AN_GEBAEUDE + NETZBEZUG + BATTERIE_ENTLADUNG; // 3375

	// Verteilung der Verbraucher
	const HAUSHALT = Math.round(VERBRAUCH_HAUS * 0.385);
	const HEIZUNG = Math.round(VERBRAUCH_HAUS * 0.415);
	const WARMWASSER = VERBRAUCH_HAUS - HAUSHALT - HEIZUNG;

	// Autarkiegrad: Anteil des Hausverbrauchs, der nicht aus dem Netz kam
	const AUTARKIEGRAD = Math.round(((VERBRAUCH_HAUS - NETZBEZUG) / VERBRAUCH_HAUS) * 100);

	// Matte Druckfarben aus layout.css (Chart.js kennt keine CSS-Variablen)
	const FARBE_PV = '#e2672f'; // --color-orange-500
	const FARBE_HEIZUNG = '#e2672f'; // --color-orange-500
	const FARBE_SPEICHER = '#7aa83a'; // --color-leaf-500
	const FARBE_WARMWASSER = '#2a9db8'; // --color-teal-500
	const FARBE_GEBAEUDE = '#2f5b78'; // --color-ink-blue
	const FARBE_NETZ = '#7c7a73'; // --color-cream-500
	const FARBE_TEXT = '#dcd8cc'; // --color-cream-100

	const fmt = (v: number, stellen = 0) =>
		v.toLocaleString('de-DE', { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

	const sankeyData: ChartData<'sankey', { from: string; to: string; flow: number }[]> = {
		datasets: [
			{
				data: [
					{ from: 'PV', to: 'Einspeisung', flow: EINSPEISUNG },
					{ from: 'PV', to: 'Haus', flow: PV_AN_GEBAEUDE },
					{ from: 'PV', to: 'Speicher', flow: BATTERIE_LADUNG },
					{ from: 'Netzbezug', to: 'Haus', flow: NETZBEZUG },
					{ from: 'Speicher', to: 'Haus', flow: BATTERIE_ENTLADUNG },
					{ from: 'Haus', to: 'Haushalt', flow: HAUSHALT },
					{ from: 'Haus', to: 'Heizung', flow: HEIZUNG },
					{ from: 'Haus', to: 'Warmwasser', flow: WARMWASSER },
				],
				// Vertikale Reihenfolge innerhalb jeder Spalte (kleiner = weiter oben)
				priority: {
					Netzbezug: 0,
					PV: 1,
					Speicher: 0,
					Haus: 1,
					Einspeisung: 2,
					Heizung: 0,
					Warmwasser: 1,
					Haushalt: 2
				},
				// Horizontale Spaltenebenen
				column: {
					PV: 0,
					Netzbezug: 0,
					Speicher: 1,
					Einspeisung: 2,
					Haus: 2,
					Haushalt: 3,
					Heizung: 3,
					Warmwasser: 3
				},
				nodeWidth: 12,
				nodePadding: 10,
				colorFrom: (ctx) => {
					const key = ctx.dataset.data[ctx.dataIndex].from;
					if (key === 'PV') return FARBE_PV;
					if (key === 'Netzbezug') return FARBE_NETZ;
					if (key === 'Speicher') return FARBE_SPEICHER;
					return FARBE_GEBAEUDE;
				},
				colorTo: (ctx) => {
					const key = ctx.dataset.data[ctx.dataIndex].to;
					if (key === 'Speicher') return FARBE_SPEICHER;
					if (key === 'Einspeisung') return FARBE_NETZ;
					if (key === 'Heizung') return FARBE_HEIZUNG;
					if (key === 'Warmwasser') return FARBE_WARMWASSER;
					return FARBE_GEBAEUDE;
				},
				colorMode: 'gradient',
				labels: {
					PV: 'PV',
					Netzbezug: 'Netzbezug',
					Speicher: 'Speicher',
					Haus: 'Haus',
					Einspeisung: 'Einspeisung',
					Haushalt: 'Haushalt',
					Heizung: 'Heizung',
					Warmwasser: 'Warmwasser'
				},
				color: FARBE_TEXT,
				font: { size: 10 }
			}
		]
	};

	const sankeyOptions: ChartOptions<'sankey'> = {
		responsive: true,
		maintainAspectRatio: false,
		plugins: {
			tooltip: {
				callbacks: {
					label: (ctx) => {
						const d = ctx.dataset.data[ctx.dataIndex];
						return `${d.from} → ${d.to}: ${fmt(d.flow)} kWh`;
					}
				}
			}
		}
	};
</script>

<!-- Ohne Kartenrahmen, Überschrift und Werte-Zeile wie bei Zähler, Monat und Jahr.
     Kompakt, schrumpft aber bei wenig Platz: der Chart gibt Höhe ab (min. 5rem), Kopf und Werte nicht. -->
<section class="relative flex max-h-full min-h-0 w-full flex-col gap-3 px-1 py-2">
	<!-- Kopfzeile: Titel links, Erzeugung rechts -->
	<div class="flex shrink-0 items-center justify-between">
		<h2 class="text-xs font-light tracking-[0.22em] text-cream-300 uppercase">Energiefluss</h2>
		<span class="text-xs font-light text-cream-300/70 tabular-nums">
			{fmt(PV_ERZEUGT)} kWh erzeugt
		</span>
	</div>

	<!-- Werte-Zeile: Autarkie | Eingespeist | Bezogen. Die Farbpunkte ersetzen die Legende. -->
	<div class="grid shrink-0 grid-cols-3 divide-x divide-ink-800">
		<div class="px-2 text-center">
			<div class="text-xl font-semibold text-leaf-500 tabular-nums">
				{AUTARKIEGRAD}<span class="ml-0.5 text-xs font-light text-cream-300">%</span>
			</div>
			<div
				class="mt-0.5 flex items-center justify-center gap-1.5 text-xs font-light tracking-wide text-cream-300/70"
			>
				<span class="h-1.5 w-1.5 rounded-full bg-leaf-500"></span>Autarkie
			</div>
		</div>
		<div class="px-2 text-center">
			<div class="text-xl font-semibold text-teal-500 tabular-nums">
				{fmt(EINSPEISUNG)}<span class="ml-1 text-xs font-light text-cream-300">kWh</span>
			</div>
			<div
				class="mt-0.5 flex items-center justify-center gap-1.5 text-xs font-light tracking-wide text-cream-300/70"
			>
				<span class="h-1.5 w-1.5 rounded-full bg-teal-500"></span>Eingespeist
			</div>
		</div>
		<div class="px-2 text-center">
			<div class="text-xl font-semibold text-cream-100 tabular-nums">
				{fmt(NETZBEZUG)}<span class="ml-1 text-xs font-light text-cream-300">kWh</span>
			</div>
			<div
				class="mt-0.5 flex items-center justify-center gap-1.5 text-xs font-light tracking-wide text-cream-300/70"
			>
				<span class="h-1.5 w-1.5 rounded-full bg-cream-500"></span>Bezogen
			</div>
		</div>
	</div>

	<!-- Sankey: gleiche feste Höhe wie bei Monat und Jahr -->
	<div class="relative h-32 min-h-20 w-full shrink">
		<SvelteChart type="sankey" data={sankeyData} options={sankeyOptions} />
	</div>
</section>
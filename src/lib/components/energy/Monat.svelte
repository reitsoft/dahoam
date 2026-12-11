<!-- src/lib/components/energy/Monat.svelte -->
<script lang="ts">
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import Calendar from '@lucide/svelte/icons/calendar';
	import { Bar } from 'svelte-chartjs';
	import {
		Chart as ChartJS,
		Tooltip,
		BarElement,
		LinearScale,
		CategoryScale,
		type ChartData,
		type ChartOptions,
		type ScriptableContext
	} from 'chart.js';

	ChartJS.register(Tooltip, BarElement, LinearScale, CategoryScale);

	// netzbezug: kWh aus dem Netz, pv: kWh Eigenverbrauch aus der PV (null = noch keine Daten)
	let {
		verbrauchProTag
	}: {
		verbrauchProTag: { tag: number; netzbezug: number | null; pv: number | null }[];
	} = $props();

	// Gleiche Farben wie bei Verbrauch: Netz = Teal, PV = Orange
	const NETZ_RGB = '42, 157, 184';
	const PV_RGB = '226, 103, 47';

	const fmt = (v: number, stellen = 1) =>
		v.toLocaleString('de-DE', { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

	const labels = $derived(verbrauchProTag.map((d) => String(d.tag)));
	const netzPunkte = $derived(verbrauchProTag.map((d) => d.netzbezug));
	const pvPunkte = $derived(verbrauchProTag.map((d) => d.pv));
	const hatPv = $derived(verbrauchProTag.some((d) => d.pv !== null));

	// Gesamtverbrauch je Tag = Netzbezug + PV-Anteil (null, wenn für den Tag nichts vorliegt)
	const tagesSummen = $derived(
		verbrauchProTag.map((d) =>
			d.netzbezug === null && d.pv === null ? null : (d.netzbezug ?? 0) + (d.pv ?? 0)
		)
	);

	const verbrauchMonat = $derived(
		Math.round(tagesSummen.reduce((sum: number, v) => sum + (v ?? 0), 0) * 10) / 10
	);

	// Höchster Tagesverbrauch des Monats
	const maxVerbrauch = $derived(Math.max(0, ...tagesSummen.filter((v): v is number => v !== null)));

	// Index des Tages mit dem höchsten Verbrauch (-1, wenn es keinen gibt)
	const maxIndex = $derived(maxVerbrauch > 0 ? tagesSummen.indexOf(maxVerbrauch) : -1);

	// Der Max-Tag wird hervorgehoben: Netz-Segment in Orange, PV-Segment (falls vorhanden) in Amber
	const MAX_NETZ_RGB = '226, 103, 47';
	const MAX_PV_RGB = '248, 168, 92';

	// Verlauf je Balkensegment: oben volle Deckkraft, unten 20 %.
	// rgbFor liefert die Farbe je Balken, so kann der Max-Tag abweichen.
	function verlauf(rgbFor: (index: number) => string) {
		return (context: ScriptableContext<'bar'>) => {
			const rgb = rgbFor(context.dataIndex);
			const { ctx, chartArea } = context.chart;
			const bar = context.chart.getDatasetMeta(context.datasetIndex).data[context.dataIndex] as
				BarElement | undefined;
			if (!chartArea || !bar) return `rgb(${rgb})`;
			const { y, base } = bar.getProps(['y', 'base'], true);
			if (
				typeof y !== 'number' ||
				typeof base !== 'number' ||
				!Number.isFinite(y) ||
				!Number.isFinite(base)
			)
				return `rgb(${rgb})`;
			const gradient = ctx.createLinearGradient(0, y, 0, base);
			gradient.addColorStop(0, `rgba(${rgb}, 1.0)`);
			gradient.addColorStop(1, `rgba(${rgb}, 0.2)`);
			return gradient;
		};
	}

	const netzFarbe = (i: number) => (i === maxIndex ? MAX_NETZ_RGB : NETZ_RGB);
	const pvFarbe = (i: number) => (i === maxIndex ? MAX_PV_RGB : PV_RGB);

	const chartData = $derived<ChartData<'bar'>>({
		labels,
		datasets: [
			{
				label: 'Netzbezug',
				data: netzPunkte,
				backgroundColor: verlauf(netzFarbe),
				hoverBackgroundColor: (ctx) => `rgb(${netzFarbe(ctx.dataIndex)})`,
				borderSkipped: false,
				// Liegt PV darüber, bleibt die Oberkante des Netz-Segments gerade
				borderRadius: (ctx) =>
					pvPunkte[ctx.dataIndex] ? { topLeft: 0, topRight: 0, bottomLeft: 4, bottomRight: 4 } : 4
			},
			{
				label: 'Eigenerzeugung',
				data: pvPunkte,
				backgroundColor: verlauf(pvFarbe),
				hoverBackgroundColor: (ctx) => `rgb(${pvFarbe(ctx.dataIndex)})`,
				borderSkipped: false,
				borderRadius: { topLeft: 4, topRight: 4, bottomLeft: 0, bottomRight: 0 }
			}
		]
	});

	const chartOptions = $derived<ChartOptions<'bar'>>({
		responsive: true,
		maintainAspectRatio: false,
		plugins: {
			legend: { display: false },
			tooltip: {
				enabled: true,
				mode: 'index',
				intersect: false,
				displayColors: true,
				boxWidth: 8,
				boxHeight: 8,
				filter: (item) => item.parsed.y !== null && item.parsed.y !== undefined,
				callbacks: {
					title: (items) => (items.length ? `Tag ${items[0].label}` : ''),
					label: (context) => `${context.dataset.label}: ${fmt(context.parsed.y ?? 0)} kWh`,
					footer: (items) =>
						hatPv && items.length
							? `Gesamt: ${fmt(items.reduce((s, i) => s + (i.parsed.y ?? 0), 0))} kWh`
							: ''
				}
			}
		},
		scales: {
			x: {
				stacked: true,
				grid: { display: false },
				border: { display: false },
				ticks: {
					color: 'rgba(154, 156, 166, 0.6)', // cream-300
					font: { size: 10 },
					maxRotation: 0,
					autoSkip: false,
					// Nur jeden 5. Tag beschriften (5, 10, 15, ...), der Tooltip nutzt weiter die vollen Labels
					callback: (_wert, index) => {
						const tag = verbrauchProTag[index]?.tag;
						return tag !== undefined && tag % 5 === 0 ? String(tag) : '';
					}
				}
			},
			y: {
				stacked: true,
				display: false,
				grid: { display: false },
				beginAtZero: true,
				// Höchster Balken füllt die volle Höhe
				max: maxVerbrauch > 0 ? maxVerbrauch : 1
			}
		}
	});
</script>

<!-- Ohne Kartenrahmen, Überschrift und Werte-Zeile wie bei Verbrauch und den Geräten.
     Kompakt, schrumpft aber bei wenig Platz: der Chart gibt Höhe ab (min. 5rem), Kopf und Werte nicht. -->
<section class="relative flex max-h-full min-h-0 w-full flex-col gap-3 px-1 py-2">
	<!-- Kopfzeile: Titel links, Legende rechts -->
	<div class="flex shrink-0 items-center justify-between">
		<h2 class="text-xs font-light tracking-[0.22em] text-cream-300 uppercase">Aktueller Monat</h2>

		{#if hatPv}
			<div class="flex items-center gap-3 text-xs font-light text-cream-300/70">
				<span class="flex items-center gap-1.5">
					<span class="h-2 w-2 rounded-full bg-teal-500"></span>Netz
				</span>
				<span class="flex items-center gap-1.5">
					<span class="h-2 w-2 rounded-full bg-orange-500"></span>PV
				</span>
			</div>
		{/if}
	</div>

	<!-- Werte-Zeile: Gesamt | Max. Tageswert, wie bei Verbrauch -->
	<div class="grid shrink-0 grid-cols-2 divide-x divide-ink-800">
		<div class="px-3 text-center">
			<div
				class="flex items-center justify-center gap-2 text-2xl font-semibold text-cream-100 tabular-nums"
			>
				<Calendar class="h-5 w-5 shrink-0 stroke-[1.75] text-cream-300/70" />
				<span>
					{fmt(verbrauchMonat)}<span class="ml-1 text-sm font-light text-cream-300">kWh</span>
				</span>
			</div>
			<div class="mt-0.5 text-xs font-light tracking-wide text-cream-300/70">Gesamt</div>
		</div>
		<div class="px-3 text-center">
			<div
				class="flex items-center justify-center gap-2 text-2xl font-semibold text-orange-500 tabular-nums"
			>
				<TrendingUp class="h-5 w-5 shrink-0 stroke-[1.75]" />
				<span>
					{fmt(maxVerbrauch)}<span class="ml-1 text-sm font-light text-cream-300">kWh</span>
				</span>
			</div>
			<div class="mt-0.5 text-xs font-light tracking-wide text-cream-300/70">Max. Tageswert</div>
		</div>
	</div>

	<!-- Balken mit Tagesbeschriftung: feste Höhe, damit die Komponente kompakt bleibt -->
	<div class="relative h-32 min-h-20 w-full shrink">
		<Bar data={chartData} options={chartOptions} />
	</div>
</section>
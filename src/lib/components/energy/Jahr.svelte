<!-- src/lib/components/energy/Jahr.svelte -->
<script lang="ts">
	import ChartNoAxesColumnIncreasing from '@lucide/svelte/icons/chart-no-axes-column-increasing';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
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

	// Erlaubt auch `null` für zukünftige/unvollständige Monate
	let { data = [] }: { data?: (number | null)[] } = $props();

	const monateLabels = [
		'Jan',
		'Feb',
		'Mär',
		'Apr',
		'Mai',
		'Jun',
		'Jul',
		'Aug',
		'Sep',
		'Okt',
		'Nov',
		'Dez'
	];

	// Akzentfarbe Teal (--color-teal-500)
	const TEAL_RGB = '42, 157, 184';

	const fmt = (v: number, stellen = 0) =>
		v.toLocaleString('de-DE', { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

	let verbrauchGesamt = $derived(data.reduce((acc: number, v) => acc + (v ?? 0), 0));

	// Monatsdurchschnitt nur über Monate mit Daten
	let avgMonat = $derived.by(() => {
		const aktiv = data.filter((v): v is number => v !== null && v !== undefined && v > 0);
		return aktiv.length === 0 ? 0 : verbrauchGesamt / aktiv.length;
	});

	// Verlauf je Balken: oben volle Deckkraft, unten 20 %.
	// Die Pixelpositionen kommen aus der Y-Skala und den Daten, nicht aus der Geometrie des
	// Balken-Elements. Beim ersten Zeichnen (vor allem auf Mobilgeräten) steht die Balkenhöhe noch
	// nicht fest, ein Verlauf mit Länge 0 wird dann gar nicht gezeichnet. Die Balken erschienen erst
	// nach dem Antippen.
	function verlauf(context: ScriptableContext<'bar'>) {
		const einfarbig = `rgb(${TEAL_RGB})`;
		const { ctx, chartArea, scales } = context.chart;
		if (!chartArea || !scales.y) return einfarbig;
		const y = scales.y.getPixelForValue(data[context.dataIndex] ?? 0);
		const base = scales.y.getPixelForValue(0);
		if (!Number.isFinite(y) || !Number.isFinite(base) || Math.abs(base - y) < 1) return einfarbig;
		const gradient = ctx.createLinearGradient(0, y, 0, base);
		gradient.addColorStop(0, `rgba(${TEAL_RGB}, 1.0)`);
		gradient.addColorStop(1, `rgba(${TEAL_RGB}, 0.2)`);
		return gradient;
	}

	let chartData = $derived<ChartData<'bar'>>({
		labels: monateLabels,
		datasets: [
			{
				label: 'Haushalt',
				// null bleibt null: kein Balken und kein Tooltip für Monate ohne Daten
				data: data.map((v) => v ?? null),
				backgroundColor: verlauf,
				hoverBackgroundColor: `rgb(${TEAL_RGB})`,
				borderRadius: 4,
				borderSkipped: false
			}
		]
	});

	const chartOptions: ChartOptions<'bar'> = {
		responsive: true,
		maintainAspectRatio: false,
		plugins: {
			legend: { display: false },
			tooltip: {
				enabled: true,
				mode: 'index',
				intersect: false,
				displayColors: false,
				filter: (item) => item.parsed.y !== null && item.parsed.y !== undefined,
				callbacks: {
					title: (items) => items[0].label,
					label: (context) => `${fmt(context.parsed.y ?? 0, 1)} kWh`
				}
			}
		},
		scales: {
			x: {
				grid: { display: false },
				border: { display: false },
				ticks: {
					color: 'rgba(154, 156, 166, 0.6)', // cream-300
					font: { size: 10 },
					maxRotation: 0
				}
			},
			y: {
				display: false,
				grid: { display: false },
				beginAtZero: true
			}
		}
	};
</script>

<!-- Ohne Kartenrahmen, Überschrift und Werte-Zeile wie bei Verbrauch, Monat und den Geräten.
     Kompakt, schrumpft aber bei wenig Platz: der Chart gibt Höhe ab (min. 5rem), Kopf und Werte nicht. -->
<section class="relative flex max-h-full min-h-0 w-full flex-col gap-3 px-1 py-2">
	<h2
		class="shrink-0 text-xs font-light tracking-[0.22em] text-cream-300 uppercase"
	>
		Jahresverbrauch
	</h2>

	<!-- Werte-Zeile: Gesamt | Ø pro Monat, wie bei Verbrauch -->
	<div class="grid shrink-0 grid-cols-2 divide-x divide-ink-800">
		<div class="px-3 text-center">
			<div
				class="flex items-center justify-center gap-2 text-2xl font-semibold text-cream-100 tabular-nums"
			>
				<ChartNoAxesColumnIncreasing
					class="h-5 w-5 shrink-0 stroke-[1.75] text-cream-300/70"
				/>
				<span>
					{fmt(verbrauchGesamt)}<span class="ml-1 text-sm font-light text-cream-300">kWh</span>
				</span>
			</div>
			<div class="mt-0.5 text-xs font-light tracking-wide text-cream-300/70">Gesamt</div>
		</div>
		<div class="px-3 text-center">
			<div
				class="flex items-center justify-center gap-2 text-2xl font-semibold text-teal-500 tabular-nums"
			>
				<TrendingUp class="h-5 w-5 shrink-0 stroke-[1.75]" />
				<span>
					{fmt(avgMonat)}<span class="ml-1 text-sm font-light text-cream-300">kWh</span>
				</span>
			</div>
			<div class="mt-0.5 text-xs font-light tracking-wide text-cream-300/70">Ø pro Monat</div>
		</div>
	</div>

	<!-- Balken mit Monatsbeschriftung: feste Höhe, damit die Komponente kompakt bleibt -->
	<div class="relative h-32 min-h-20 w-full shrink">
		<Bar data={chartData} options={chartOptions} />
	</div>
</section>
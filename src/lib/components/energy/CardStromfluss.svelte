<!-- $lib/components/energy/CardStromflussV2.svelte -->
<script lang="ts">
    import type { ChartData, ChartOptions } from 'chart.js';
    import Waypoints from '@lucide/svelte/icons/waypoints';
    import { Chart as SvelteChart } from 'svelte-chartjs';
    import { Chart as ChartJS, Tooltip } from 'chart.js';
    import { SankeyController, Flow } from 'chartjs-chart-sankey';

    ChartJS.register(SankeyController, Flow, Tooltip);

    // Baseline-Werte
    const PV_ERZEUGT = 3200;
    const NETZBEZUG = 1110;
    const EINSPEISUNG = 900;
    const BATTERIE_LADUNG = 635;
    const BATTERIE_VERLUST = 35; // Umwandlungsverluste beim Laden/Entladen
    const BATTERIE_ENTLADUNG = BATTERIE_LADUNG - BATTERIE_VERLUST; // 600

    // 1. Reiner Direktverbrauch aus PV im Haus (ohne Speicher & ohne Einspeisung)
    const PV_AN_GEBAEUDE = PV_ERZEUGT - BATTERIE_LADUNG - EINSPEISUNG; // 1665

    // 2. Gesamter Zufluss und Verbrauch im Gebäude
    const VERBRAUCH_HAUS = PV_AN_GEBAEUDE + NETZBEZUG + BATTERIE_ENTLADUNG; // 3375

    // 3. Verteilung der Haus-Verbraucher basierend auf dem echten Hausverbrauch
    const HAUSHALT = Math.round(VERBRAUCH_HAUS * 0.385); // 1299
    const HEIZUNG = Math.round(VERBRAUCH_HAUS * 0.415);  // 1401
    const WARMWASSER = VERBRAUCH_HAUS - HAUSHALT - HEIZUNG; // 675 (exakt ausgleichend)

    // Autarkiegrad: Anteil des Hausverbrauchs, der nicht aus dem Netz bezogen wurde
    const AUTARKIEGRAD = Math.round(((VERBRAUCH_HAUS - NETZBEZUG) / VERBRAUCH_HAUS) * 100); // 67%

    // Matte Druckfarben aus layout.css
    const FARBE_PV = '#e2672f';       // --color-orange-500
    const FARBE_HEIZUNG = '#e2672f';  // --color-orange-500
    const FARBE_SPEICHER = '#7aa83a'; // --color-leaf-500
    const FARBE_WARMWASSER = '#2a9db8'; // --color-teal-500
    const FARBE_GEBAEUDE = '#2f5b78'; // --color-ink-blue
    const FARBE_NETZ = '#7c7a73';     // --color-cream-500
    const FARBE_TEXT = '#dcd8cc';     // --color-cream-100

    const sankeyDataV2: ChartData<'sankey', { from: string; to: string; flow: number }[]> = {
        datasets: [
            {
                data: [
                    { from: 'PV', to: 'Gebäude', flow: PV_AN_GEBAEUDE },
                    { from: 'PV', to: 'Speicher', flow: BATTERIE_LADUNG },
                    { from: 'Speicher', to: 'Gebäude', flow: BATTERIE_ENTLADUNG },
                    { from: 'Netzbezug', to: 'Gebäude', flow: NETZBEZUG },
                    { from: 'Gebäude', to: 'Haushalt', flow: HAUSHALT },
                    { from: 'Gebäude', to: 'Heizung', flow: HEIZUNG },
                    { from: 'Gebäude', to: 'Warmwasser', flow: WARMWASSER },
                    { from: 'PV', to: 'Einspeisung', flow: EINSPEISUNG }
                ],
                // Vertikale Reihenfolge innerhalb jeder Spalte (kleiner = weiter oben)
                priority: {
                    PV: 0,
                    Netzbezug: 1,
                    Speicher: 0,
                    Einspeisung: 0,
                    Gebäude: 1,
                    Heizung: 0,
                    Warmwasser: 1,
                    Haushalt: 2
                },
                // Horizontale Spaltenebenen
                column: {
                    PV: 0,
                    Netzbezug: 0,
                    Einspeisung: 2,
                    Speicher: 1,
                    Gebäude: 2,
                    Haushalt: 3,
                    Heizung: 3,
                    Warmwasser: 3
                },
                nodeWidth: 8,
                nodePadding: 12,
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
                    if (key === 'Gebäude') return FARBE_GEBAEUDE;
                    if (key === 'Heizung') return FARBE_HEIZUNG;
                    if (key === 'Warmwasser') return FARBE_WARMWASSER;
                    return FARBE_GEBAEUDE;
                },
                colorMode: 'gradient',
                labels: {
                    PV: 'PV',
                    Netzbezug: 'Netzbezug',
                    Speicher: 'Speicher',
                    Gebäude: 'Gebäude',
                    Einspeisung: 'Einspeisung',
                    Haushalt: 'Haushalt',
                    Heizung: 'Heizung',
                    Warmwasser: 'Warmwasser'
                },
                color: FARBE_TEXT,
                font: { size: 11 }
            }
        ]
    };

    const sankeyOptionsV2: ChartOptions<'sankey'> = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            tooltip: {
                callbacks: {
                    label: (ctx) => {
                        const d = ctx.dataset.data[ctx.dataIndex];
                        return `${d.from} → ${d.to}: ${d.flow.toLocaleString('de-DE')} kWh`;
                    }
                }
            }
        }
    };
</script>

<div class="card-paper flex h-full flex-col overflow-hidden p-3">
    <div class="flex shrink-0 items-center justify-between px-1 pb-3">
        <div class="flex items-center gap-3">
            <div
                class="tile-paper flex h-9 w-9 shrink-0 items-center justify-center text-cream-100/75"
            >
                <Waypoints class="h-5 w-5" />
            </div>
            <div class="flex flex-col">
                <span class="text-xs font-medium tracking-wide text-cream-300/60 uppercase">
                    Stromfluss (V2)
                </span>
                <div class="flex items-baseline gap-1">
                    <span class="text-2xl font-semibold tracking-tight text-cream-100">
                        {PV_ERZEUGT.toLocaleString('de-DE')}
                    </span>
                    <span class="text-xs font-medium text-cream-300/65">kWh erzeugt</span>
                </div>
            </div>
        </div>

        <div class="flex flex-col gap-0.5 self-end pb-0.5 text-xs font-medium text-cream-300/70">
            <div class="flex items-center gap-1.5 whitespace-nowrap">
                <span class="h-2 w-2 rounded-full bg-leaf-500"></span>
                <span>Autarkiegrad: <span class="text-cream-100/75">{AUTARKIEGRAD}%</span></span>
            </div>
            <div class="flex items-center gap-1.5 whitespace-nowrap">
                <span class="h-2 w-2 rounded-full bg-teal-500"></span>
                <span>Eingespeist: <span class="text-cream-100/75">{EINSPEISUNG} kWh</span></span>
            </div>
            <div class="flex items-center gap-1.5 whitespace-nowrap">
                <span class="h-2 w-2 rounded-full bg-cream-500"></span>
                <span>Bezogen: <span class="text-cream-100/75">{NETZBEZUG} kWh</span></span>
            </div>
        </div>
    </div>

    <div class="relative w-full flex-1 overflow-hidden pt-1">
        <SvelteChart type="sankey" data={sankeyDataV2} options={sankeyOptionsV2} />
    </div>
</div>
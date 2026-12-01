<script lang="ts">
	import { Sun, Zap } from '@lucide/svelte';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';

	let { strom }: {
		strom: {
			kwhHeute: number; // Netzbezug heute
			pvKwhHeute?: number | null; // optional: ohne Wert wird der Dummy genutzt
			kwhMonat: number;
		};
	} = $props();

	const PV_DUMMY_KWH = 1.2;

	// kwhHeute = Netzbezug, pvKwhHeute = selbst verbrauchter PV-Strom
	const netz = $derived(Math.max(strom.kwhHeute, 0));
	const pv = $derived(Math.max(strom.pvKwhHeute ?? PV_DUMMY_KWH, 0));
	const gesamt = $derived(netz + pv);
	const pvAnteil = $derived(gesamt > 0 ? (pv / gesamt) * 100 : 0);
	const netzAnteil = $derived(gesamt > 0 ? (netz / gesamt) * 100 : 0);
	const istDummy = $derived(strom.pvKwhHeute == null);

	const fmt = (v: number) => v.toLocaleString('de-DE', { maximumFractionDigits: 1 });
</script>

<!-- Stromverbrauch -->
<div class="card-paper flex h-full flex-col justify-between gap-3 p-3">
	<div class="flex items-baseline justify-between px-2">
		<span class="text-xs font-bold tracking-wide text-cream-100/50 uppercase">Verbrauch</span>
	</div>

	<div class="grid grid-cols-2 divide-x divide-ink-800">
		<div class="flex items-center gap-3 pr-4 pl-1">
			<div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-orange-500/15">
				<Zap class="h-5 w-5 stroke-3 text-orange-500" />
			</div>
			<div class="min-w-0">
				<div class="flex items-baseline gap-1.5">
					<span class="text-2xl leading-tight font-bold text-cream-100">{fmt(gesamt)}</span>
					<span class="text-sm font-medium text-cream-300">kWh</span>
				</div>
				<div class="truncate text-xs text-cream-100/50">Heute gesamt</div>
			</div>
		</div>

		<div class="flex items-center gap-3 pl-4">
			<div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-500/15">
				<CalendarDays class="h-5 w-5 stroke-3 text-teal-500" />
			</div>
			<div class="min-w-0">
				<div class="flex items-baseline gap-1.5 whitespace-nowrap">
					<span class="text-2xl leading-tight font-bold text-cream-100">{fmt(strom.kwhMonat)}</span>
					<span class="text-sm font-medium text-cream-300">kWh</span>
				</div>
				<div class="truncate text-xs text-cream-100/50">Diesen Monat</div>
			</div>
		</div>
	</div>

	<!-- PV / Netz Balken: beide Seiten immer sichtbar, mit Mindestbreite -->
	<div
		class="flex h-7 w-full overflow-hidden rounded-full bg-ink-inset"
		role="img"
		aria-label="{fmt(pv)} kWh PV, {fmt(netz)} kWh Netz"
	>
		<div
			class="flex min-w-[5.5rem] items-center justify-center gap-1.5 overflow-hidden bg-orange-500/90 px-2.5 text-sm font-semibold whitespace-nowrap text-cream-100 text-shadow-lg transition-[flex-grow] duration-500"
			style="flex: {pvAnteil} 1 0%"
		>
			<Sun class="size-3.5 shrink-0" />
			<span>{fmt(pv)} kWh{istDummy ? '*' : ''}</span>
		</div>
		<div
			class="flex min-w-[5.5rem] items-center justify-center gap-1.5 overflow-hidden bg-teal-500/90 px-2.5 text-sm font-semibold whitespace-nowrap text-cream-100 text-shadow-lg transition-[flex-grow] duration-500"
			style="flex: {netzAnteil} 1 0%"
		>
			<span>{fmt(netz)} kWh</span>
			<Zap class="size-3.5 shrink-0" />
		</div>
	</div>
</div>
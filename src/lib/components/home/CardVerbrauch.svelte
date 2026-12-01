<script lang="ts">
	import { Sun, Zap } from '@lucide/svelte';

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
		{#if gesamt > 0}
			<span class="text-xs font-medium text-orange-400">
				{fmt(pvAnteil)} % PV{istDummy ? '*' : ''}
			</span>
		{/if}
	</div>

	<div class="grid grid-cols-2 divide-x divide-ink-800">
		<div class="flex flex-col justify-center pr-4 pl-2">
			<div class="flex items-baseline gap-1.5">
				<span class="text-2xl leading-tight font-bold text-cream-100">{fmt(gesamt)}</span>
				<span class="text-sm font-medium text-cream-300">kWh</span>
			</div>
			<span class="mt-0.5 truncate text-xs text-cream-100/50">Heute gesamt</span>
		</div>

		<div class="flex flex-col justify-center pl-4">
			<div class="flex items-baseline gap-1.5 whitespace-nowrap">
				<span class="text-2xl leading-tight font-bold text-cream-100">{fmt(strom.kwhMonat)}</span>
				<span class="text-sm font-medium text-cream-300">kWh</span>
			</div>
			<span class="mt-0.5 truncate text-xs text-cream-100/50">Diesen Monat</span>
		</div>
	</div>

	<!-- PV / Netz Balken: beide Seiten immer sichtbar, mit Mindestbreite -->
	<div
		class="flex h-7 w-full overflow-hidden rounded-full bg-ink-inset"
		role="img"
		aria-label="{fmt(pv)} kWh PV, {fmt(netz)} kWh Netz"
	>
		<div
			class="flex min-w-[5.5rem] items-center justify-center gap-1.5 overflow-hidden bg-orange-500 px-2.5 text-xs font-semibold whitespace-nowrap text-ink-950 transition-[flex-grow] duration-500"
			style="flex: {pvAnteil} 1 0%"
		>
			<Sun class="size-3.5 shrink-0" />
			<span>{fmt(pv)} kWh{istDummy ? '*' : ''}</span>
		</div>
		<div
			class="flex min-w-[5.5rem] items-center justify-center gap-1.5 overflow-hidden bg-teal-500 px-2.5 text-xs font-semibold whitespace-nowrap text-ink-950 transition-[flex-grow] duration-500"
			style="flex: {netzAnteil} 1 0%"
		>
			<span>{fmt(netz)} kWh</span>
			<Zap class="size-3.5 shrink-0" />
		</div>
	</div>
</div>
<!-- routes/shutters/+page.svelte -->
<script lang="ts">
	import Viewport from '$lib/components/Viewport.svelte';
	import AppHeader from '$lib/components/AppHeader.svelte';
	import ShutterRow from '$lib/components/shutters/ShutterRow.svelte';
	import { shutterStore } from '$lib/stores/shutters.sse.svelte';
	import { SHUTTER_LIST } from '$lib/config/shutters';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import Octagon from '@lucide/svelte/icons/octagon';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';

	$effect(() => {
		const disconnect = shutterStore.connect();
		return () => disconnect?.();
	});

	const isConnecting = $derived(Object.keys(shutterStore.states).length === 0);

	let isOpeningAll = $state(false);
	let isClosingAll = $state(false);
	let isStoppingAll = $state(false);

	function anyBusy() {
		return isConnecting || isOpeningAll || isClosingAll || isStoppingAll;
	}

	async function allTo(pos: number, busyFlag: 'open' | 'close') {
		if (anyBusy()) return;

		if (busyFlag === 'open') isOpeningAll = true;
		else isClosingAll = true;

		try {
			await Promise.all(SHUTTER_LIST.map((s) => shutterStore.sendCommand(s.id, pos)));
		} finally {
			if (busyFlag === 'open') isOpeningAll = false;
			else isClosingAll = false;
		}
	}

	async function stopAll() {
		if (anyBusy()) return;

		isStoppingAll = true;
		try {
			await Promise.all(SHUTTER_LIST.map((s) => shutterStore.sendCommand(s.id, 'stop')));
		} finally {
			isStoppingAll = false;
		}
	}
</script>

<svelte:head>
	<title>Rolläden</title>
</svelte:head>
<Viewport>
	<AppHeader title="Rollos" />

	<main class="no-scrollbar flex min-h-0 w-full flex-1 flex-col overflow-y-auto px-4 py-2">
		{#if isConnecting}
			<div class="flex flex-1 flex-col items-center justify-center gap-3 text-cream-300">
				<LoaderCircle class="h-6 w-6 animate-spin text-teal-500" />
				<span class="text-sm">Verbinde…</span>
			</div>
		{:else}
			<!-- Eine gemeinsame Karte füllt die ganze Höhe, jede Zeile bekommt gleich viel Platz -->
			<div class="card-paper flex flex-1 flex-col divide-y divide-ink-800 overflow-hidden px-3 py-2">
	{#each SHUTTER_LIST as shutter (shutter.id)}
		<div class="flex min-h-0 flex-1 flex-col justify-center py-1">
			<ShutterRow {shutter} />
		</div>
	{/each}
</div>
		{/if}
	</main>

	{#snippet footer()}
		<footer class="shrink-0 px-4 pt-1 pb-2">
			<div class="card-paper mx-auto grid w-full grid-cols-3 gap-2 p-2">
				<button
					type="button"
					onclick={() => allTo(10, 'close')}
					disabled={anyBusy()}
					class="btn-round w-full rounded-2xl! py-2.5 active:scale-95 disabled:opacity-50"
				>
					<span class="flex flex-col items-center gap-1">
						{#if isClosingAll}
							<LoaderCircle class="h-5 w-5 animate-spin text-teal-500" />
						{:else}
							<ArrowDown class="h-5 w-5 stroke-3 text-teal-500" />
						{/if}
						<span class="text-[11px] font-medium">Alle runter</span>
					</span>
				</button>

				<button
					type="button"
					onclick={stopAll}
					disabled={anyBusy()}
					class="btn-round w-full rounded-2xl! py-2.5 active:scale-95 disabled:opacity-50"
				>
					<span class="flex flex-col items-center gap-1">
						{#if isStoppingAll}
							<LoaderCircle class="h-5 w-5 animate-spin text-orange-500" />
						{:else}
							<Octagon class="h-5 w-5 stroke-3 text-orange-500" />
						{/if}
						<span class="text-[11px] font-medium">Stop</span>
					</span>
				</button>

				<button
					type="button"
					onclick={() => allTo(100, 'open')}
					disabled={anyBusy()}
					class="btn-round w-full rounded-2xl! py-2.5 active:scale-95 disabled:opacity-50"
				>
					<span class="flex flex-col items-center gap-1">
						{#if isOpeningAll}
							<LoaderCircle class="h-5 w-5 animate-spin text-teal-500" />
						{:else}
							<ArrowUp class="h-5 w-5 stroke-3 text-teal-500" />
						{/if}
						<span class="text-[11px] font-medium">Alle hoch</span>
					</span>
				</button>
			</div>
		</footer>
	{/snippet}
</Viewport>

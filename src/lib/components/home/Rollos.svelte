<!-- $lib/components/home/Rollos.svelte -->
<script lang="ts">
	import ShutterRow from '$lib/components/shutters/ShutterRow.svelte';
	import { shutterStore } from '$lib/stores/shutters.sse.svelte';
	import { SHUTTER_LIST } from '$lib/config/shutters';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import Octagon from '@lucide/svelte/icons/octagon';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';

	// Live-Zustand per SSE, solange der Tab sichtbar ist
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
			isOpeningAll = false;
			isClosingAll = false;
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

<!-- Rollos: nutzt die volle Höhe; Überschrift oben, Zeilen füllen den Platz, Sammelsteuerung unten -->
<div class="relative flex h-full min-h-full w-full flex-1 flex-col gap-4 pb-4">
	<h2 class="shrink-0 px-1 pt-1 text-xs font-light tracking-[0.22em] text-cream-300 uppercase">
		Rollos
	</h2>

	{#if isConnecting}
		<div class="flex flex-1 flex-col items-center justify-center gap-3 text-cream-300">
			<LoaderCircle class="h-6 w-6 animate-spin text-cream-100/70" />
			<span class="text-sm font-light">Verbinde…</span>
		</div>
	{:else}
		<!-- Eine gemeinsame Glas-Karte füllt die Höhe, jede Zeile bekommt gleich viel Platz -->
		<div
			class="rollos-glas flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl px-3 py-2"
		>
			{#each SHUTTER_LIST as shutter (shutter.id)}
				<div class="flex min-h-0 flex-1 flex-col justify-center py-1">
					<ShutterRow {shutter} />
				</div>
			{/each}
		</div>
	{/if}

	<!-- Sammelsteuerung: Glas-Spur mit Bühne wie die Lüfter-Steuerung im Bad -->
	<div class="buehne relative isolate shrink-0 pt-2">
		<div class="glas relative flex h-15 w-full items-center justify-between gap-1 rounded-full p-1.5">
			<button
				type="button"
				onclick={() => allTo(10, 'close')}
				disabled={anyBusy()}
				class="steuer flex h-12 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full text-cream-100/80 [-webkit-tap-highlight-color:transparent]"
			>
				{#if isClosingAll}
					<LoaderCircle class="h-5 w-5 animate-spin" />
				{:else}
					<ArrowDown class="h-5 w-5 stroke-2" />
				{/if}
				<span class="text-[10px] font-medium tracking-wide uppercase">Alle runter</span>
			</button>

			<button
				type="button"
				onclick={stopAll}
				disabled={anyBusy()}
				class="steuer flex h-12 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full text-orange-500 [-webkit-tap-highlight-color:transparent]"
			>
				{#if isStoppingAll}
					<LoaderCircle class="h-5 w-5 animate-spin" />
				{:else}
					<Octagon class="h-5 w-5 stroke-2" />
				{/if}
				<span class="text-[10px] font-medium tracking-wide uppercase">Stop</span>
			</button>

			<button
				type="button"
				onclick={() => allTo(100, 'open')}
				disabled={anyBusy()}
				class="steuer flex h-12 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full text-cream-100/80 [-webkit-tap-highlight-color:transparent]"
			>
				{#if isOpeningAll}
					<LoaderCircle class="h-5 w-5 animate-spin" />
				{:else}
					<ArrowUp class="h-5 w-5 stroke-2" />
				{/if}
				<span class="text-[10px] font-medium tracking-wide uppercase">Alle hoch</span>
			</button>
		</div>
	</div>
</div>

<style>
	/* Steuerknöpfe auf der Glas-Spur: nur Icon und Text, beim Drücken schimmert die Fläche auf */
	.steuer {
		transition:
			transform 150ms ease-out,
			background-color 150ms ease-out,
			opacity 150ms ease-out;
	}

	.steuer:active:not(:disabled) {
		transform: scale(0.95);
		background-color: rgb(255 255 255 / 0.1);
	}

	.steuer:disabled {
		opacity: 0.5;
	}

	/* Glas-Karte für die Zeilen */
	.rollos-glas {
		background-image: linear-gradient(135deg, rgb(255 255 255 / 0.08) 0%, rgb(255 255 255 / 0.02) 100%);
		border: 1px solid rgb(255 255 255 / 0.14);
		-webkit-backdrop-filter: blur(18px) saturate(150%);
		backdrop-filter: blur(18px) saturate(150%);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.16),
			0 8px 24px rgb(var(--shadow-rgb) / 0.3);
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
</style>
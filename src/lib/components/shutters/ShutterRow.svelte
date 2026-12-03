<!-- src/lib/components/shutters/ShutterRow.svelte -->
<script lang="ts">
	import { shutterStore } from '$lib/stores/shutters.sse.svelte';
	import SquareMenu from '@lucide/svelte/icons/square-menu';
	import Square from '@lucide/svelte/icons/square';

	type Shutter = { id: string; name: string };

	let { shutter }: { shutter: Shutter } = $props();

	const KNOB = 30; // Durchmesser des Knobs
	const HIT = 36;  // Höhe der Bedienfläche (Touch-Ziel)

	let sliderEl: HTMLDivElement;

	let localPos = $state<number | undefined>();
	let isDragging = $state(false);
	let pendingCommand = $state(false);

	const remoteState = $derived(shutterStore.states[shutter.id]?.state);
	const isMoving = $derived(remoteState === 'opening' || remoteState === 'closing');

	$effect(() => {
		const remotePos = shutterStore.states[shutter.id]?.pos;
		if (remotePos !== undefined && !isDragging && !pendingCommand) {
			localPos = remotePos;
		}
	});

	const position = $derived(localPos ?? shutterStore.states[shutter.id]?.pos ?? 0);

	function updatePosition(e: MouseEvent | TouchEvent, element: HTMLDivElement) {
		const rect = element.getBoundingClientRect();
		const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
		// Knob-Mitte läuft von KNOB/2 bis Breite - KNOB/2
		const usable = rect.width - KNOB;
		const offsetX = clientX - rect.left - KNOB / 2;
		localPos = Math.max(0, Math.min(100, Math.round((offsetX / usable) * 100)));
	}

	function handlePointerDown(e: MouseEvent | TouchEvent, element: HTMLDivElement) {
		isDragging = true;
		updatePosition(e, element);
	}

	function handlePointerMove(e: MouseEvent | TouchEvent, element: HTMLDivElement) {
		if (isDragging) updatePosition(e, element);
	}

	async function handlePointerUp() {
		if (!isDragging) return;
		isDragging = false;

		const newPos = localPos;
		const currentRemotePos = shutterStore.states[shutter.id]?.pos;

		if (newPos === undefined || newPos === currentRemotePos) {
			localPos = undefined;
			return;
		}

		pendingCommand = true;
		try {
			await shutterStore.sendCommand(shutter.id, newPos);
		} catch (err) {
			console.error(`Fehler beim Senden des Commands für ${shutter.id}:`, err);
		} finally {
			pendingCommand = false;
			localPos = undefined;
		}
	}
</script>

<svelte:window
	onmouseup={handlePointerUp}
	ontouchend={handlePointerUp}
	onmousemove={(e) => {
		if (isDragging && sliderEl) updatePosition(e, sliderEl);
	}}
/>

<div class="flex h-full min-h-0 w-full flex-col justify-center gap-1">
	<span class="px-1 text-xs leading-none font-medium text-cream-100">
		{shutter.name}
	</span>

	<div class="flex items-center gap-2.5">
		<!-- <SquareMenu class="h-5 w-5 shrink-0 text-cream-300/60" /> -->

		<!-- Bedienfläche so hoch wie der Knopf -->
		<div
	bind:this={sliderEl}
	role="slider"
	aria-valuenow={position}
	aria-valuemin={0}
	aria-valuemax={100}
	aria-label={shutter.name}
	tabindex="0"
	class="relative min-w-0 flex-1 cursor-pointer touch-none"
	style="height: {HIT}px;"
	onmousedown={(e) => handlePointerDown(e, sliderEl)}
	ontouchstart={(e) => handlePointerDown(e, sliderEl)}
	ontouchmove={(e) => handlePointerMove(e, sliderEl)}
>
	<!-- Track: tief eingelassen -->
	<div
		class="track-inset pointer-events-none absolute inset-x-0 top-1/2 h-5 -translate-y-1/2 overflow-hidden"
		style="box-shadow:
			inset 0 3px 6px rgb(var(--shadow-rgb) / 0.85),
			inset 0 0 0 1px rgb(0 0 0 / 0.35),
			0 1px 0 rgb(255 255 255 / 0.06);"
	>
		<!-- Fill: bis zur Knob-Mitte, mit eigener Tiefe -->
		<div
			class="absolute inset-y-0 left-0 rounded-full transition-[width] duration-150 ease-out {isMoving
				? 'stripes'
				: 'bg-linear-to-r from-teal-700 to-teal-500'}"
			style="width: calc({KNOB / 2}px + (100% - {KNOB}px) * {position / 100});
				box-shadow: inset 0 2px 3px rgb(0 0 0 / 0.35), inset 0 -1px 0 rgb(255 255 255 / 0.12);"
		></div>
	</div>

	<!-- Knob: eloxiertes Aluminium, fast schwarz -->
	<div
		class="pointer-events-none absolute flex items-center justify-center rounded-full transition-[left] duration-150 ease-out"
		style="
			top: {(HIT - KNOB) / 2}px;
			width: {KNOB}px; height: {KNOB}px;
			left: calc((100% - {KNOB}px) * {position / 100});
			background:
				repeating-conic-gradient(from 0deg, rgb(255 255 255 / 0.035) 0deg 2deg, transparent 2deg 4deg),
				conic-gradient(from 20deg, #2b2c32, #4a4c55, #1d1e22, #3c3e46, #2b2c32, #494b54, #1d1e22, #3c3e46, #2b2c32);
			box-shadow:
				inset 0 0 0 1px rgb(255 255 255 / 0.1),
				inset 0 1px 0 rgb(255 255 255 / 0.28),
				0 2px 3px rgb(var(--shadow-rgb) / 0.7),
				0 5px 10px rgb(var(--shadow-rgb) / 0.55);
		"
	>
		<!-- Gefräste Mulde in der Mitte -->
		<span
			class="flex h-3 w-3 items-center justify-center rounded-full"
			style="background: radial-gradient(circle at 35% 30%, #34363d, #141519);
				box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.7), 0 1px 0 rgb(255 255 255 / 0.12);"
		>
			{#if isMoving}
				<span class="h-1.5 w-1.5 rounded-full bg-orange-500 shadow-[0_0_6px_rgb(226_103_47/0.8)]"></span>
			{/if}
		</span>
	</div>
</div>

		<!-- <Square class="h-5 w-5 shrink-0 text-cream-300/60" /> -->
	</div>
</div>
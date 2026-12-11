<script lang="ts">
	import { tick, type Snippet } from 'svelte';

	let {
		open = $bindable(false),
		title,
		label = title,
		onclose,
		children
	}: {
		open?: boolean;
		/** Überschrift im Griff-Bereich */
		title: string;
		/** Accessible Name des Dialogs (Default: title) */
		label?: string;
		onclose?: () => void;
		children?: Snippet;
	} = $props();

	let dragY = $state(0);
	let dragging = $state(false);
	let startY = 0;
	let startZeit = 0;

	let dialogEl = $state<HTMLDivElement>();
	let opener: HTMLElement | null = null;

	/** Hängt das Element an <body>, damit `fixed` nicht vom umgebenden Layout beeinflusst wird. */
	function portal(node: HTMLElement) {
		document.body.appendChild(node);
		return {
			destroy() {
				node.remove();
			}
		};
	}

	function schliessen() {
		if (!open) return;
		open = false;
		dragY = 0;
		onclose?.();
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

	// Beim Öffnen: Fokus in den Drawer, Body-Scroll sperren.
	// Beim Schließen (Cleanup): Scroll freigeben, Fokus zurück an den Auslöser.
	$effect(() => {
		if (!open) return;

		opener = document.activeElement as HTMLElement | null;
		dragY = 0;
		tick().then(() => dialogEl?.focus());

		const vorher = document.body.style.overflow;
		document.body.style.overflow = 'hidden';

		return () => {
			document.body.style.overflow = vorher;
			opener?.focus();
			opener = null;
		};
	});
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && open && schliessen()} />

<!-- Bottom-Drawer (an <body> gehängt) -->
<div use:portal>
	<!-- Hintergrund: Tippen schließt -->
	<button
		type="button"
		tabindex="-1"
		aria-label="Schließen"
		onclick={schliessen}
		class="fixed inset-0 z-[60] bg-ink-950/80 backdrop-blur-[2px] transition-opacity duration-300 {open
			? 'opacity-100'
			: 'pointer-events-none opacity-0'}"
	></button>

	<div
		bind:this={dialogEl}
		role="dialog"
		aria-modal="true"
		aria-label={label}
		aria-hidden={!open}
		inert={!open}
		tabindex="-1"
		style:transform={open ? `translateY(${dragY}px)` : 'translateY(100%)'}
		class="drawer-surface fixed inset-x-0 bottom-0 z-[70] flex max-h-[85dvh] flex-col rounded-t-[1.25rem] {dragging
			? ''
			: 'transition-transform duration-300 ease-out'}"
	>
		<!-- Griff + Titel: hier wird gewischt -->
		<div
			role="presentation"
			class="shrink-0 cursor-grab touch-none px-4 pt-3 pb-2.5 select-none active:cursor-grabbing"
			onpointerdown={dragStart}
			onpointermove={dragMove}
			onpointerup={dragEnde}
			onpointercancel={dragEnde}
		>
			<div class="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ink-600/80"></div>
			<div class="flex items-center justify-between border-b border-ink-700/70 pb-2.5">
				<span class="text-xs font-semibold tracking-wider text-cream-300 uppercase">{title}</span>
			</div>
		</div>

		<!-- Inhalt (scrollbar, falls zu hoch) -->
		<div
			class="no-scrollbar flex flex-col gap-4 overflow-y-auto overscroll-contain px-4 pt-1 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
		>
			{@render children?.()}
		</div>
	</div>
</div>

<style>
	/* Erhabene Dialogfläche im Soft-Dark-Stil mit oberer Lichtkante und Schatten nach oben */
	.drawer-surface {
		background-color: var(--color-ink-800);
		background-image: var(--raised-gradient);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.08),
			inset 0 0 0 1px rgb(255 255 255 / 0.04),
			0 -8px 28px rgb(var(--shadow-rgb) / 0.55);
	}
</style>
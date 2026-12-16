<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import House from '@lucide/svelte/icons/house';
	import Zap from '@lucide/svelte/icons/zap';
	import WashingMachine from '@lucide/svelte/icons/washing-machine';
	import School from '@lucide/svelte/icons/school';

	const items = [
		{ href: resolve('/'), label: 'Haus', icon: House },
		{ href: resolve('/energy'), label: 'Energie', icon: Zap },
		{ href: resolve('/geraete'), label: 'Geräte', icon: WashingMachine },
		{ href: resolve('/school'), label: 'Schule', icon: School }
	];

	const routeIndex = $derived(
		items.findIndex((item) =>
			item.href === '/'
				? page.url.pathname === '/'
				: page.url.pathname.startsWith(item.href)
		)
	);

	// Optimistisch: Kapsel startet sofort beim Tippen, nicht erst nach dem Laden der Route
	let pending = $state<number | null>(null);
	const activeIndex = $derived(pending ?? routeIndex);

	$effect(() => {
		page.url.pathname; // Abhängigkeit
		pending = null;
	});
</script>

<div
	class="z-50 w-full shrink-0 px-3 pt-1"
	style="padding-bottom: calc(0.5rem + env(safe-area-inset-bottom));"
>
	<div class="buehne relative isolate">
		<nav aria-label="Hauptnavigation" class="glas h-14 rounded-full p-1.5">
			<div
				class="relative grid h-full gap-1"
				style="--n:{items.length}; --i:{Math.max(activeIndex, 0)}; grid-template-columns: repeat(var(--n), minmax(0, 1fr));"
			>
				<span class="pille" style:opacity={activeIndex >= 0 ? 1 : 0} aria-hidden="true"></span>

				{#each items as item, i (item.href)}
					<a
						href={item.href}
						aria-label={item.label}
						aria-current={i === routeIndex ? 'page' : undefined}
						onclick={() => (pending = i)}
						class="relative z-10 flex h-11 items-center justify-center rounded-full transition-[transform,color] duration-300 [-webkit-tap-highlight-color:transparent] active:scale-95
							{i === activeIndex ? 'text-cream-100' : 'text-cream-100/60 hover:text-cream-100'}"
					>
						<item.icon class="h-6 w-6 stroke-2" />
					</a>
				{/each}
			</div>
		</nav>
	</div>
</div>

<style>
	/* .buehne::before und .glas liegen in layout.css (@layer components) */

	.pille {
		position: absolute;
		inset-block: 0;
		left: 0;
		/* Breite einer Spalte: (100% - Lücken) / Anzahl */
		width: calc((100% - (var(--n) - 1) * 0.25rem) / var(--n));
		border-radius: 9999px;
		transform: translateX(calc(var(--i) * (100% + 0.25rem)));
		transition:
			transform 450ms cubic-bezier(0.32, 1.25, 0.5, 1), /* leichtes Überschwingen */
			opacity 200ms ease;
		will-change: transform;

		/* Optik von .nav-aktiv, ohne eigenen backdrop-filter */
		background-image:
			radial-gradient(120% 100% at 50% 0%, rgb(255 255 255 / 0.3) 0%, transparent 60%),
			linear-gradient(180deg, rgb(255 255 255 / 0.2) 0%, rgb(255 255 255 / 0.07) 100%);
		box-shadow:
			inset 0 0 0 1px rgb(255 255 255 / 0.22),
			inset 0 1px 0 rgb(255 255 255 / 0.5),
			inset 0 -1px 2px rgb(255 255 255 / 0.1),
			inset 0 0 14px rgb(255 255 255 / 0.08),
			0 3px 10px rgb(var(--shadow-rgb) / 0.4);
	}

	@media (prefers-reduced-motion: reduce) {
		.pille {
			transition: opacity 150ms ease;
		}
	}
</style>
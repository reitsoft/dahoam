<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import House from '@lucide/svelte/icons/house';
	import Zap from '@lucide/svelte/icons/zap';
	import WashingMachine from '@lucide/svelte/icons/washing-machine';
	import School from '@lucide/svelte/icons/school';
	import SquareMenu from '@lucide/svelte/icons/square-menu';
	import ArrowBigRight from '@lucide/svelte/icons/arrow-big-right';

	const items = [
		{ href: resolve('/'), label: 'Haus', icon: House },
		{ href: resolve('/shutters'), label: 'Rollos', icon: SquareMenu },
		{ href: resolve('/energy'), label: 'Energie', icon: Zap },
		{ href: resolve('/geraete'), label: 'Geräte', icon: WashingMachine },
		{ href: resolve('/school'), label: 'Schule', icon: School },
		{ href: resolve('/start'), label: 'Next', icon: ArrowBigRight },
	];
</script>

<!-- Der Wrapper bleibt unsichtbar und hält nur den Abstand zu den Rändern,
     dadurch schwebt die Leiste über dem Hintergrund. -->
<div
	class="z-50 w-full shrink-0 px-3 pt-1"
	style="padding-bottom: calc(0.5rem + env(safe-area-inset-bottom));"
>
	<nav aria-label="Hauptnavigation" class="card-raised flex h-14 items-stretch rounded-2xl! px-1.5">
		{#each items as item (item.href)}
			{@const active =
				item.href === '/'
					? page.url.pathname === item.href
					: page.url.pathname.startsWith(item.href)}

			<a
				href={item.href}
				aria-label={item.label}
				aria-current={active ? 'page' : undefined}
				class="relative flex flex-1 items-center justify-center rounded-2xl transition-colors
					{active ? 'text-cream-100' : 'text-cream-500 hover:text-cream-300'}"
			>
				{#if active}
					<!-- Aktiv-Markierung am oberen Rand mit weichem Schein nach unten -->
					<span
						aria-hidden="true"
						class="pointer-events-none absolute inset-x-2 top-0 h-8 rounded-b-2xl bg-linear-to-b from-teal-500/15 to-transparent"
					></span>
					<span
						aria-hidden="true"
						class="glow-accent absolute top-0 left-1/2 h-1 w-7 -translate-x-1/2 rounded-b-full bg-teal-500"
					></span>
				{/if}

				<item.icon class="relative h-6 w-6 stroke-2" />
			</a>
		{/each}
	</nav>
</div>

<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import House from '@lucide/svelte/icons/house';
	import PanelsTopLeft from '@lucide/svelte/icons/panels-top-left';
	import Zap from '@lucide/svelte/icons/zap';
	import WashingMachine from '@lucide/svelte/icons/washing-machine';
	import School from '@lucide/svelte/icons/school';

	const items = [
		{ href: resolve('/'), label: 'Haus', icon: House },
		{ href: resolve('/shutters'), label: 'Rollos', icon: PanelsTopLeft },
		{ href: resolve('/energy'), label: 'Energie', icon: Zap },
		{ href: resolve('/geraete'), label: 'Geräte', icon: WashingMachine },
		{ href: resolve('/school'), label: 'Schule', icon: School }
	];
</script>

<nav
	style="padding-bottom: env(safe-area-inset-bottom);"
	class="card-paper z-50 flex w-full shrink-0 items-center justify-around rounded-none border-t border-ink-800 pt-1.5 shadow-none"
>
	{#each items as item (item.href)}
		{@const active =
			item.href === '/'
				? page.url.pathname === item.href
				: page.url.pathname.startsWith(item.href)}

		<a
			href={item.href}
			aria-current={active ? 'page' : undefined}
			class="flex min-w-16 flex-col items-center gap-1 py-1 transition-colors {active
				? 'text-teal-500'
				: 'text-cream-300/60 hover:text-cream-100'}"
		>
			<item.icon class="h-5 w-5 stroke-2" />
			<span class="text-[11px] font-semibold tracking-wider uppercase">{item.label}</span>
		</a>
	{/each}
</nav>
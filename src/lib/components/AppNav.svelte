<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import House from '@lucide/svelte/icons/house';
	import Zap from '@lucide/svelte/icons/zap';
	import WashingMachine from '@lucide/svelte/icons/washing-machine';
	import School from '@lucide/svelte/icons/school';
	import SquareMenu from '@lucide/svelte/icons/square-menu';

	const items = [
		{ href: resolve('/'), label: 'Haus', icon: House },
		// { href: resolve('/shutters'), label: 'Rollos', icon: SquareMenu },
		{ href: resolve('/energy'), label: 'Energie', icon: Zap },
		{ href: resolve('/geraete'), label: 'Geräte', icon: WashingMachine },
		{ href: resolve('/school'), label: 'Schule', icon: School }
	];
</script>

<!-- Der Wrapper bleibt unsichtbar und hält nur den Abstand zu den Rändern,
     dadurch schwebt die Leiste über dem Hintergrund. -->
<div
	class="z-50 w-full shrink-0 px-3 pt-1"
	style="padding-bottom: calc(0.5rem + env(safe-area-inset-bottom));"
>
	<!-- Bühne: weicher Farbverlauf hinter dem Glas, sonst gäbe es für den Weichzeichner nichts zu verwischen -->
	<div class="buehne relative isolate">
		<nav
			aria-label="Hauptnavigation"
			class="glas flex h-14 items-center justify-between gap-1 rounded-full p-1.5"
		>
			{#each items as item (item.href)}
				{@const active =
					item.href === '/'
						? page.url.pathname === item.href
						: page.url.pathname.startsWith(item.href)}

				<a
					href={item.href}
					aria-label={item.label}
					aria-current={active ? 'page' : undefined}
					class="flex h-11 flex-1 items-center justify-center rounded-full transition-[transform,color] [-webkit-tap-highlight-color:transparent] active:scale-95
						{active ? 'nav-aktiv text-cream-100' : 'text-cream-100/60 hover:text-cream-100'}"
				>
					<item.icon class="h-6 w-6 stroke-2" />
				</a>
			{/each}
		</nav>
	</div>
</div>

<style>
	/* Bühne: weicher Farbverlauf hinter dem Glas-Element */
	.buehne::before {
		content: '';
		position: absolute;
		inset: -10px -6px;
		z-index: -1;
		border-radius: 9999px;
		background:
			radial-gradient(60% 140% at 15% 100%, rgb(226 103 47 / 0.45), transparent 70%),
			radial-gradient(55% 140% at 50% 115%, rgb(214 62 62 / 0.35), transparent 70%),
			radial-gradient(60% 140% at 85% 100%, rgb(42 157 184 / 0.45), transparent 70%);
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

	/* Aktiver Eintrag: helle, gewölbte Glaskapsel auf der Spur (Liquid-Glass-Look):
	   oben ein Glanzlicht, feine helle Kante, innen leicht aufgehellt, weicher Schatten darunter */
	.nav-aktiv {
		background-image:
			radial-gradient(120% 100% at 50% 0%, rgb(255 255 255 / 0.3) 0%, transparent 60%),
			linear-gradient(180deg, rgb(255 255 255 / 0.2) 0%, rgb(255 255 255 / 0.07) 100%);
		-webkit-backdrop-filter: blur(8px) saturate(180%);
		backdrop-filter: blur(8px) saturate(180%);
		box-shadow:
			inset 0 0 0 1px rgb(255 255 255 / 0.22),
			inset 0 1px 0 rgb(255 255 255 / 0.5),
			inset 0 -1px 2px rgb(255 255 255 / 0.1),
			inset 0 0 14px rgb(255 255 255 / 0.08),
			0 3px 10px rgb(var(--shadow-rgb) / 0.4);
	}
</style>
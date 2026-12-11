<!-- src/routes/geraete/+page.svelte -->
<script lang="ts">
	import type { PageProps } from './$types';
	import { invalidateAll } from '$app/navigation';
	import Viewport from '$lib/components/Viewport.svelte';
	import AppHeader from '$lib/components/AppHeader.svelte';
	import Geschirrspueler from '$lib/components/geraete/Geschirrspueler.svelte';
	import Waesche from '$lib/components/geraete/Waesche.svelte';
	import waschmaschineBild from '$lib/assets/waschmaschine.svg';
	import trocknerBild from '$lib/assets/trockner.svg';

	let { data }: PageProps = $props();

	// Monatsverbrauch regelmäßig und beim Zurückkehren in die App neu laden
	$effect(() => {
		const refresh = () => {
			if (!document.hidden) invalidateAll();
		};
		const id = setInterval(refresh, 10 * 60_000);
		document.addEventListener('visibilitychange', refresh);
		return () => {
			clearInterval(id);
			document.removeEventListener('visibilitychange', refresh);
		};
	});
</script>

<Viewport>
	<AppHeader title="Geräte" />

	<!-- Drei gleich hohe Zeilen teilen sich den Platz. Die Komponenten sind kompakt und
	     sitzen vertikal mittig in ihrer Zeile; der Abstand dazwischen entsteht automatisch. -->
	<main
		class="seite relative isolate flex min-h-0 flex-1 flex-col divide-y divide-ink-800 overflow-hidden px-4 pb-3"
	>
		<div class="flex min-h-0 flex-1 items-center">
			<Geschirrspueler initial={data.geschirrspueler} />
		</div>

		<div class="flex min-h-0 flex-1 items-center">
			<Waesche
				id="waschmaschine"
				name="Waschmaschine"
				bild={waschmaschineBild}
				initial={data.waesche.waschmaschine}
				verbrauchMonat={data.verbrauch.waschmaschine?.monat ?? null}
				verbrauchVormonat={data.verbrauch.waschmaschine?.vormonat ?? null}
			/>
		</div>

		<div class="flex min-h-0 flex-1 items-center">
			<Waesche
				id="trockner"
				name="Trockner"
				bild={trocknerBild}
				initial={data.waesche.trockner}
				verbrauchMonat={data.verbrauch.trockner?.monat ?? null}
				verbrauchVormonat={data.verbrauch.trockner?.vormonat ?? null}
			/>
		</div>
	</main>
</Viewport>

<style>
	/* Seitenhintergrund als Pseudo-Elemente von <main>: so zählt divide-y sie nicht als Kind
	   und sie belegen keine Grid-Zeile. Oben und unten weich ausgeblendet, damit weder an der
	   Kopfzeile noch an der Navigation eine Kante entsteht. */
	.seite::before,
	.seite::after {
		content: '';
		position: absolute;
		z-index: -1;
		pointer-events: none;
		-webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 12%, #000 88%, transparent 100%);
		mask-image: linear-gradient(to bottom, transparent 0%, #000 12%, #000 88%, transparent 100%);
	}

	/* Feste Farbfelder */
	.seite::before {
		inset: 0;
		background:
			radial-gradient(75% 24% at 10% 6%, rgb(var(--welle-orange) / 0.18), transparent 72%),
			radial-gradient(65% 26% at 96% 42%, rgb(var(--welle-teal) / 0.18), transparent 72%),
			radial-gradient(80% 26% at 6% 94%, rgb(var(--welle-blue) / 0.2), transparent 72%),
			radial-gradient(55% 20% at 92% 88%, rgb(var(--welle-teal) / 0.12), transparent 72%);
	}

	/* Zusätzliche, sehr langsam wandernde Lichter: damit die Fläche lebt, ohne abzulenken */
	.seite::after {
		inset: -10% -25%;
		background:
			radial-gradient(34% 14% at 58% 28%, rgb(var(--welle-cyan) / 0.09), transparent 72%),
			radial-gradient(34% 14% at 32% 66%, rgb(var(--welle-amber) / 0.08), transparent 72%);
		animation: hg-drift 26s ease-in-out infinite alternate;
		will-change: transform;
	}

	@keyframes hg-drift {
		from {
			transform: translate3d(-8%, -3%, 0);
		}
		to {
			transform: translate3d(8%, 3%, 0);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.seite::after {
			animation: none;
		}
	}
</style>
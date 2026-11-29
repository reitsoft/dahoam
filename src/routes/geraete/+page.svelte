<!-- src/routes/geraete/+page.svelte -->
<script lang="ts">
	import type { PageProps } from './$types';
	import { invalidateAll } from '$app/navigation';
	import Viewport from '$lib/components/Viewport.svelte';
	import AppHeader from '$lib/components/AppHeader.svelte';
	import CardGeschirrspueler from '$lib/components/geraete/CardGeschirrspueler.svelte';
	import CardWaesche from '$lib/components/geraete/CardWaesche.svelte';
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

	<main class="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden px-4 pb-3">
		<CardGeschirrspueler initial={data.geschirrspueler} />
		<CardWaesche
			id="waschmaschine"
			name="Waschmaschine"
			bild={waschmaschineBild}
			initial={data.waesche.waschmaschine}
			verbrauchMonat={data.verbrauch.waschmaschine?.monat ?? null}
			verbrauchVormonat={data.verbrauch.waschmaschine?.vormonat ?? null}
		/>
		<CardWaesche
			id="trockner"
			name="Trockner"
			bild={trocknerBild}
			initial={data.waesche.trockner}
			verbrauchMonat={data.verbrauch.trockner?.monat ?? null}
			verbrauchVormonat={data.verbrauch.trockner?.vormonat ?? null}
		/>
	</main>
</Viewport>

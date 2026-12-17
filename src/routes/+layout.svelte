<!-- routes/+layout.svelte -->
<script lang="ts">
	import './layout.css';
	import { onMount } from 'svelte';
	import { pwaInfo } from 'virtual:pwa-info';
	import { useRegisterSW } from 'virtual:pwa-register/svelte';
	import InstallPWA from '$lib/InstallPWA.svelte';
	import favicon from '$lib/assets/favicon.svg';
	import AppNav from '$lib/components/AppNav.svelte';

	let { children } = $props();
	let appH = $state('100dvh');

	let webManifestHref = $derived(pwaInfo?.webManifest?.href ?? '');

	async function lockPortrait() {
		try {
			if (screen.orientation && typeof screen.orientation.lock === "function") {
			await screen.orientation.lock("portrait");
			}
		} catch {
			// Auf iOS/Safari oder bei fehlender Berechtigung/Vollbild still ignorieren
		}
	}

window.addEventListener("DOMContentLoaded", lockPortrait);

	useRegisterSW({
		onRegistered(r) {
			console.log('SW Registered:', r);
		},
		onRegisterError(error) {
			console.error('SW registration error', error);
		}
	});

	onMount(() => {
	const update = () => {
		appH = `${Math.round(window.innerHeight)}px`;
	};
	update();

	const lockPortrait = async () => {
			try {
				if (screen.orientation && typeof screen.orientation.lock === 'function') {
					await screen.orientation.lock('portrait');
				}
			} catch {
				// Auf iOS/Safari oder ohne Berechtigung/Vollbild still ignorieren
			}
		};

		lockPortrait();

		// Erster Start: Android korrigiert die Fenstergröße verzögert
		const timers = [100, 300, 800, 1500].map((ms) => setTimeout(update, ms));

		window.addEventListener('resize', update);
		window.addEventListener('orientationchange', update);
		window.addEventListener('pageshow', update);
		document.addEventListener('visibilitychange', update);

		return () => {
			timers.forEach(clearTimeout);
			window.removeEventListener('resize', update);
			window.removeEventListener('orientationchange', update);
			window.removeEventListener('pageshow', update);
			document.removeEventListener('visibilitychange', update);
		};
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	{#if webManifestHref}
		<link rel="manifest" href={webManifestHref} crossorigin="use-credentials" />
	{/if}
</svelte:head>

<div class="flex w-full flex-col overflow-hidden bg-navy-950 text-cream-100"
	style:height={appH}>
  <InstallPWA />
  
  <!-- Content nimmt den gesamten verbleibenden Platz ein -->
  <main class="flex min-h-0 flex-1 flex-col overflow-hidden">
    {@render children()}
  </main>

  <!-- AppNav sitzt ganz unten im Flex-Fluss -->
  <AppNav />
</div>

<style>
  /* Verhindert das elastische Overscrolling auf iOS im Hintergrund */
  :global(html, body) {
    margin: 0;
    padding: 0;
    height: 100%;
    overflow: hidden;
    overscroll-behavior: none;
  }

  :global(.rotate-hint) {
    display: none;
  }

  /* Fallback, falls ein Gerät trotz Portrait-Wunsch in Landscape wechselt */
  @media screen and (orientation: landscape) and (max-width: 900px) {
    :global(.dashboard-content) {
      display: none;
    }

    :global(.rotate-hint) {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100dvh;
      padding: 2rem;
      text-align: center;
    }
  }
</style>


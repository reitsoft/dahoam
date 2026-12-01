<!-- $lib/InstallPWA.svelte -->
<script lang="ts">
	import { onMount } from 'svelte';

	interface BeforeInstallPromptEvent extends Event {
		prompt(): Promise<void>;
		userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
	}

	const DISMISS_KEY = 'pwa-install-dismissed';

	let deferredPrompt: BeforeInstallPromptEvent | null = $state(null);
	let showInstallButton = $state(false);

	function isDismissed(): boolean {
		try {
			return localStorage.getItem(DISMISS_KEY) === '1';
		} catch {
			return false;
		}
	}

	onMount(() => {
		const handleBeforeInstallPrompt = (e: Event) => {
			e.preventDefault();
			deferredPrompt = e as BeforeInstallPromptEvent;
			showInstallButton = !isDismissed();
		};

		const handleAppInstalled = () => {
			showInstallButton = false;
			deferredPrompt = null;
		};

		window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
		window.addEventListener('appinstalled', handleAppInstalled);

		return () => {
			window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
			window.removeEventListener('appinstalled', handleAppInstalled);
		};
	});

	async function installPWA() {
		if (!deferredPrompt) return;

		showInstallButton = false;
		await deferredPrompt.prompt();

		const { outcome } = await deferredPrompt.userChoice;
		if (outcome === 'accepted') {
			console.log('PWA wurde installiert');
		}
		deferredPrompt = null;
	}

	function dismiss() {
		showInstallButton = false;
		try {
			localStorage.setItem(DISMISS_KEY, '1');
		} catch {
			/* Speicher nicht verfügbar – dann nur für diese Sitzung ausblenden */
		}
	}
</script>

{#if showInstallButton}
	<div
		class="tile-paper flex shrink-0 items-center gap-2 rounded-none border-b border-ink-800 px-3 py-1.5 text-xs text-cream-300/85"
	>
		<span class="min-w-0 flex-1 truncate">Dahoam als App installieren</span>

		<button
			type="button"
			onclick={installPWA}
			class="shrink-0 rounded-xl border border-teal-700 bg-teal-700/35 px-2.5 py-1 font-semibold text-teal-500 transition-colors hover:bg-teal-700/50 active:opacity-85"
		>
			Installieren
		</button>

		<button
			type="button"
			onclick={dismiss}
			aria-label="Hinweis ausblenden"
			class="shrink-0 rounded-xl p-1 text-cream-300/65 transition-colors hover:bg-ink-800 hover:text-cream-100"
		>
			<svg
				xmlns="http://www.w3.org/2000/svg"
				width="14"
				height="14"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2.5"
				stroke-linecap="round"
				stroke-linejoin="round"
			>
				<path d="M18 6 6 18" />
				<path d="m6 6 12 12" />
			</svg>
		</button>
	</div>
{/if}
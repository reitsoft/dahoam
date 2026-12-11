<!-- $lib/components/home/AppHeader.svelte -->
<script lang="ts">
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CircleHelp from '@lucide/svelte/icons/circle-help';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';

	import BottomDrawer from '$lib/components/BottomDrawer.svelte';

	let { title }: { title: string } = $props();

	// Antwort von /api/mqtt/status (siehe mqtt-stats.ts)
	interface MqttStatus {
		connected: boolean;
		host: string | null;
		clientId: string | null;
		connectedSinceS: number | null;
		reconnects: number;
		lastError: { message: string; ageS: number } | null;
		messages: { in: number; out: number; inPerSec: number; outPerSec: number };
		bytes: { in: number; out: number; inPerSec: number; outPerSec: number };
		topics: { seen: number; seenCapped: boolean; subscriptions: number };
		lastMessageAgeS: number | null;
		keepalive: { intervalS: number | null; pingMs: number | null; pingAgeS: number | null };
		collectingSinceS: number;
		// nur mit ?ping=1 bzw. ?detail=1
		roundtripMs?: number | null;
		subscriptionList?: string[];
		topTopics?: { topic: string; count: number; bytes: number; lastAgeS: number }[];
	}

	// null = noch unbekannt (erste Abfrage läuft), true = verbunden, false = getrennt
	let mqttVerbunden = $state<boolean | null>(null);
	let serverErreichbar = $state(true);
	let status = $state<MqttStatus | null>(null);
	let offen = $state(false);

	// Nur die jeweils neueste Antwort übernehmen
	let anfrageNr = 0;

	async function pruefeMqtt(detail: boolean) {
		const nr = ++anfrageNr;
		try {
			const res = await fetch(
				detail ? '/api/mqtt/status?ping=1&detail=1' : '/api/mqtt/status',
				{ cache: 'no-store' }
			);
			if (!res.ok) throw new Error(String(res.status));
			const data: MqttStatus = await res.json();
			if (nr !== anfrageNr) return;
			status = data;
			serverErreichbar = true;
			mqttVerbunden = data.connected === true;
		} catch {
			if (nr !== anfrageNr) return;
			// Server nicht erreichbar -> es besteht auch keine nutzbare MQTT-Verbindung
			status = null;
			serverErreichbar = false;
			mqttVerbunden = false;
		}
	}

	// Geschlossen: alle 10 s nur der Basisstatus.
	// Offen: alle 3 s inkl. Roundtrip-Ping und Topic-Details.
	$effect(() => {
		const detail = offen;
		const intervalMs = detail ? 3_000 : 10_000;

		pruefeMqtt(detail);

		const id = setInterval(() => {
			if (!document.hidden) pruefeMqtt(detail);
		}, intervalMs);
		const onVisible = () => {
			if (!document.hidden) pruefeMqtt(detail);
		};
		document.addEventListener('visibilitychange', onVisible);

		return () => {
			clearInterval(id);
			document.removeEventListener('visibilitychange', onVisible);
		};
	});

	let statusText = $derived(
		mqttVerbunden === null
			? 'MQTT: Status wird geprüft'
			: mqttVerbunden
				? 'MQTT verbunden'
				: 'MQTT nicht verbunden'
	);

	// ---------------------------------------------------------------------
	// Formatierung
	// ---------------------------------------------------------------------

	function zahl(n: number | null | undefined, stellen = 0): string {
		if (n == null || !Number.isFinite(n)) return '–';
		return n.toLocaleString('de-DE', {
			minimumFractionDigits: stellen,
			maximumFractionDigits: stellen
		});
	}

	function bytes(n: number | null | undefined): string {
		if (n == null || !Number.isFinite(n)) return '–';
		if (n < 1024) return `${zahl(n)} B`;
		if (n < 1024 ** 2) return `${zahl(n / 1024, 1)} kB`;
		if (n < 1024 ** 3) return `${zahl(n / 1024 ** 2, 1)} MB`;
		return `${zahl(n / 1024 ** 3, 2)} GB`;
	}

	function dauer(s: number | null | undefined): string {
		if (s == null || !Number.isFinite(s)) return '–';
		if (s < 60) return `${Math.round(s)} s`;
		const m = Math.floor(s / 60);
		if (m < 60) return `${m} min`;
		const h = Math.floor(m / 60);
		if (h < 24) return `${h} h ${m % 60} min`;
		return `${Math.floor(h / 24)} d ${h % 24} h`;
	}

	function vor(s: number | null | undefined): string {
		if (s == null) return '–';
		return s < 2 ? 'gerade eben' : `vor ${dauer(s)}`;
	}

	const ms = (v: number | null | undefined) => (v == null ? '–' : `${zahl(v, 1)} ms`);

	// ---------------------------------------------------------------------
	// Inhalt des Drawers
	// ---------------------------------------------------------------------

	const uebersicht = $derived.by(() => {
		if (mqttVerbunden === null) {
			return {
				titel: 'Status wird geprüft',
				badge: 'Prüfung',
				text: 'Die erste Abfrage läuft noch.',
				iconFarbe: 'text-cream-300',
				badgeKlasse: 'bg-ink-800 text-cream-300',
				ringKlasse: '',
				icon: CircleHelp
			};
		}
		if (!serverErreichbar) {
			return {
				titel: 'Server nicht erreichbar',
				badge: 'Offline',
				text: 'Die Statusabfrage schlägt fehl. Damit besteht auch keine nutzbare MQTT-Verbindung.',
				iconFarbe: 'text-orange-500',
				badgeKlasse: 'bg-orange-500/15 text-orange-500',
				ringKlasse: 'ring-1 ring-orange-500/35',
				icon: TriangleAlert
			};
		}
		if (mqttVerbunden) {
			return {
				titel: 'Verbunden',
				badge: 'Aktiv',
				text: status?.host
					? `Die Verbindung zum Broker ${status.host} steht.`
					: 'Die Verbindung zum Broker steht.',
				iconFarbe: 'text-teal-500',
				badgeKlasse: 'bg-teal-500/15 text-teal-500',
				ringKlasse: 'ring-1 ring-teal-500/30',
				icon: CircleCheck
			};
		}
		return {
			titel: 'Nicht verbunden',
			badge: 'Getrennt',
			text: status?.lastError
				? `Letzter Fehler (${vor(status.lastError.ageS)}): ${status.lastError.message}`
				: 'Der Server hat aktuell keine Verbindung zum Broker.',
			iconFarbe: 'text-orange-500',
			badgeKlasse: 'bg-orange-500/15 text-orange-500',
			ringKlasse: 'ring-1 ring-orange-500/35',
			icon: TriangleAlert
		};
	});

	interface Wert {
		label: string;
		wert: string;
		hinweis?: string;
		warn?: boolean;
		akzent?: boolean;
	}

	interface Gruppe {
		titel: string;
		spalten: 'grid-cols-2' | 'grid-cols-3';
		werte: Wert[];
	}

	let gruppen = $derived<Gruppe[]>([
		{
			titel: 'Verbindung',
			spalten: 'grid-cols-2',
			werte: [
				{
					label: 'Verbunden seit',
					wert: dauer(status?.connectedSinceS),
					hinweis: status?.clientId ? `Client ${status.clientId}` : undefined
				},
				{
					label: 'Reconnects',
					wert: zahl(status?.reconnects),
					hinweis: 'seit Serverstart',
					warn: (status?.reconnects ?? 0) > 0
				}
			]
		},
		{
			titel: 'Latenz',
			spalten: 'grid-cols-2',
			werte: [
				{
					label: 'Roundtrip',
					wert: ms(status?.roundtripMs),
					hinweis:
						status?.roundtripMs === null && mqttVerbunden
							? 'Keine Antwort vom Broker'
							: 'Client → Broker → Client',
					warn: status?.roundtripMs === null && mqttVerbunden === true,
					akzent: status?.roundtripMs != null && mqttVerbunden === true
				},
				{
					label: 'Keepalive-Ping',
					wert: ms(status?.keepalive.pingMs),
					hinweis:
						status?.keepalive.pingAgeS != null
							? `${vor(status.keepalive.pingAgeS)}, alle ${dauer(status.keepalive.intervalS)}`
							: 'noch kein Ping gemessen'
				}
			]
		},
		{
			titel: 'Traffic',
			spalten: 'grid-cols-2',
			werte: [
				{
					label: 'Nachrichten ein',
					wert: zahl(status?.messages.in),
					hinweis: `${zahl(status?.messages.inPerSec, 1)} / s`
				},
				{
					label: 'Nachrichten aus',
					wert: zahl(status?.messages.out),
					hinweis: `${zahl(status?.messages.outPerSec, 1)} / s`
				},
				{
					label: 'Daten ein',
					wert: bytes(status?.bytes.in),
					hinweis: `${bytes(status?.bytes.inPerSec)} / s`
				},
				{
					label: 'Daten aus',
					wert: bytes(status?.bytes.out),
					hinweis: `${bytes(status?.bytes.outPerSec)} / s`
				}
			]
		},
		{
			titel: 'Topics',
			spalten: 'grid-cols-3',
			werte: [
				{
					label: 'Gesehen',
					wert: zahl(status?.topics.seen),
					hinweis: status?.topics.seenCapped ? 'Limit erreicht' : undefined
				},
				{ label: 'Abonniert', wert: zahl(status?.topics.subscriptions) },
				{ label: 'Letzte Nachricht', wert: vor(status?.lastMessageAgeS) }
			]
		}
	]);
</script>

<header
	style="padding-top: calc(0.5rem + env(safe-area-inset-top));"
	class="flex w-full shrink-0 items-center justify-between px-6 pb-2"
>
	<div>
		<h1
			class="font-handwriting font-bold tracking-wide whitespace-nowrap text-cream-100"
			style="font-size: clamp(1.25rem, 7vw, 2.25rem);"
		>
			{title}
		</h1>
	</div>

	<!-- Negatives Margin + Padding vergrößern die Tippfläche, ohne das Layout zu verschieben -->
	<button
		type="button"
		onclick={() => (offen = true)}
		aria-haspopup="dialog"
		aria-expanded={offen}
		aria-label={statusText}
		title={statusText}
		class="-m-2 flex shrink-0 cursor-pointer items-center justify-center p-2 transition-opacity active:opacity-70"
	>
		<span
			aria-hidden="true"
			class="block h-6 w-6 rounded-lg transition-colors duration-300 {mqttVerbunden === null
				? 'text-cream-300/45'
				: mqttVerbunden
					? 'text-teal-500'
					: 'text-orange-500'}"
			style="background-color: currentColor;
				-webkit-mask: url('/mqtt-icon-transparent.svg') center / contain no-repeat;
				mask: url('/mqtt-icon-transparent.svg') center / contain no-repeat;"
		></span>
	</button>
</header>

<BottomDrawer bind:open={offen} title="MQTT" label="MQTT-Status">
	<!-- Übersicht als Status-Hero -->
	<div
		class="tile-paper flex items-start justify-between gap-3 px-3.5 py-3 {uebersicht.ringKlasse}"
	>
		<div class="flex min-w-0 items-start gap-3">
			<div
				class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink-900/90 {uebersicht.iconFarbe} {mqttVerbunden
					? 'glow-accent'
					: ''}"
			>
				<uebersicht.icon class="h-4 w-4 stroke-[2.25]" />
			</div>
			<div class="min-w-0">
				<div class="flex items-center gap-2">
					<span class="text-sm font-semibold text-cream-100">{uebersicht.titel}</span>
					<span
						class="rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wider uppercase {uebersicht.badgeKlasse}"
					>
						{uebersicht.badge}
					</span>
				</div>
				<p class="mt-1 text-xs leading-relaxed break-words text-cream-300">
					{uebersicht.text}
				</p>
			</div>
		</div>
	</div>

	{#each gruppen as gruppe (gruppe.titel)}
		<section class="flex flex-col gap-2">
			<div class="flex items-center justify-between px-0.5">
				<h3 class="text-[11px] font-semibold tracking-wider text-cream-500 uppercase">
					{gruppe.titel}
				</h3>
			</div>
			<dl class="grid gap-2 {gruppe.spalten}">
				{#each gruppe.werte as { label, wert, hinweis, warn, akzent } (label)}
					<div
						class="tile-paper flex min-w-0 flex-col justify-between px-3 py-2.5 {warn
							? 'ring-1 ring-orange-500/35'
							: ''}"
					>
						<dt class="truncate text-[11px] font-medium text-cream-300">{label}</dt>
						<dd
							class="mt-1 truncate text-lg leading-tight font-semibold tracking-tight tabular-nums {warn
								? 'text-orange-500'
								: akzent
									? 'text-teal-500'
									: 'text-cream-100'}"
						>
							{wert}
						</dd>
						{#if hinweis}
							<div class="mt-1 truncate text-[11px] leading-tight text-cream-500">
								{hinweis}
							</div>
						{/if}
					</div>
				{/each}
			</dl>
		</section>
	{/each}

	{#if status?.topTopics?.length}
		<section class="flex flex-col gap-2">
			<div class="flex items-center justify-between px-0.5">
				<h3 class="text-[11px] font-semibold tracking-wider text-cream-500 uppercase">
					Aktivste Topics
				</h3>
				<span class="text-[11px] text-cream-500 tabular-nums">
					{status.topTopics.length} Einträge
				</span>
			</div>
			<ul class="flex flex-col gap-1.5">
				{#each status.topTopics as t (t.topic)}
					<li class="tile-paper flex items-center justify-between gap-3 px-3 py-2.5">
						<span
							class="min-w-0 truncate rounded bg-ink-900/80 px-1.5 py-0.5 font-mono text-[11px] text-cream-100"
							title={t.topic}
						>
							{t.topic}
						</span>
						<span class="shrink-0 text-right text-xs text-cream-500 tabular-nums">
							<span class="font-semibold text-cream-100">{zahl(t.count)}</span>
							<span class="mx-1 text-ink-600">•</span>
							<span class="text-cream-300">{vor(t.lastAgeS)}</span>
						</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if status?.subscriptionList?.length}
		<section class="flex flex-col gap-2">
			<div class="flex items-center justify-between px-0.5">
				<h3 class="text-[11px] font-semibold tracking-wider text-cream-500 uppercase">
					Abonnements
				</h3>
				<span class="text-[11px] text-cream-500 tabular-nums">
					{status.subscriptionList.length}
				</span>
			</div>
			<div class="flex flex-wrap gap-1.5">
				{#each status.subscriptionList as s (s)}
					<span
						class="tile-paper rounded-lg px-2.5 py-1 font-mono text-[11px] text-cream-300"
					>
						{s}
					</span>
				{/each}
			</div>
		</section>
	{/if}
</BottomDrawer>
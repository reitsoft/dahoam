<!-- src/lib/components/energy/Energiefluss.svelte -->
<script lang="ts">
	// ── Daten in kWh (noch Dummy-Werte) ─────────────────────────────
	const PV_ERZEUGT = 3200;
	const NETZBEZUG = 1110;
	const EINSPEISUNG = 900;
	const BATTERIE_LADUNG = 635;
	const BATTERIE_VERLUST = 35; // Umwandlungsverluste beim Laden/Entladen
	const BATTERIE_ENTLADUNG = BATTERIE_LADUNG - BATTERIE_VERLUST; // 600

	const PV_DIREKT = PV_ERZEUGT - BATTERIE_LADUNG - EINSPEISUNG; // 1665
	const VERBRAUCH_HAUS = PV_DIREKT + BATTERIE_ENTLADUNG + NETZBEZUG; // 3375

	const HAUSHALT = Math.round(VERBRAUCH_HAUS * 0.385);
	const HEIZUNG = Math.round(VERBRAUCH_HAUS * 0.415);
	const WASSER = VERBRAUCH_HAUS - HAUSHALT - HEIZUNG;

	const ZUFLUSS = PV_ERZEUGT + NETZBEZUG;
	// Autarkiegrad: Anteil des Hausverbrauchs, der nicht aus dem Netz kam
	const AUTARKIEGRAD = Math.round(((VERBRAUCH_HAUS - NETZBEZUG) / VERBRAUCH_HAUS) * 100);

	const fmt = (v: number) => v.toLocaleString('de-DE', { maximumFractionDigits: 0 });
	const r1 = (v: number) => Math.round(v * 10) / 10;

	// ── Farben (Hex, weil sie in SVG-Verläufen stehen) ──────────────
	const FARBE = {
		pv: '#e2672f', // --color-orange-500
		netz: '#2a9db8', // --color-teal-500 (Bezug und Einspeisung)
		speicher: '#7aa83a', // --color-leaf-500
		haus: '#2f5b78', // --color-ink-blue
		haushalt: '#3d7a9f', // Abstufungen von ink-blue
		heizung: '#d97b29', // warmer Akzent wie im Ziel-Design
		wasser: '#5f9bbd'
	};
	const TEXT_HELLGRAU = '#e5e7eb';
	const TEXT_WEISS = '#ffffff';
	const RECHTECK_SCHLEIER = 'rgb(0 0 0 / 0.16)';

	// ── Geometrie (viewBox 360 × 196) ───────────────────────────────
	const B = 360;
	const H = 196;
	const G = 6; // Abstand zwischen den Knoten rechts
	const G_QUELLE = 20; // Luft zwischen PV und Netzbezug: hier läuft der Speicher durch

	// Breite der Knoten: links schmaler (PV, Netzbezug), rechts breiter für Namen + Zahl
	const NW = 50;
	const ZW = 58;

	// Spalten: Quellen | Speicher | Haus | Senken
	const X_Q = 2;
	const X_S = 82;
	const SW = 54;
	const X_H = 178; // leicht nach rechts versetzt
	const HW = 48; // breit genug für waagerechten Text + Zahl untereinander
	const X_Z = B - ZW - 1;

	// Eine einzige Skala (px je kWh) für alle Ströme
	const k = Math.min((H - G_QUELLE) / ZUFLUSS, (H - 3 * G) / (EINSPEISUNG + VERBRAUCH_HAUS));
	const h = (v: number) => v * k;

	type Knoten = {
		id: string;
		wert: number;
		farbe: string;
		glow: string;
		x: number;
		y: number;
		w: number;
		h: number;
	};

	const pv: Knoten = {
		id: 'PV',
		wert: PV_ERZEUGT,
		farbe: FARBE.pv,
		glow: 'rgb(226 103 47 / 0.22)',
		x: X_Q,
		y: 0,
		w: NW,
		h: h(PV_ERZEUGT)
	};
	const netz: Knoten = {
		id: 'Netzbezug',
		wert: NETZBEZUG,
		farbe: FARBE.netz,
		glow: 'rgb(42 157 184 / 0.22)',
		x: X_Q,
		y: pv.h + G_QUELLE,
		w: NW,
		h: h(NETZBEZUG)
	};

	// Rechte Spalte: Einspeisung als oberste "Überholspur", darunter die Verbraucher
	const einsp: Knoten = {
		id: 'Einspeisung',
		wert: EINSPEISUNG,
		farbe: FARBE.netz,
		glow: 'rgb(42 157 184 / 0.2)',
		x: X_Z,
		y: 0,
		w: ZW,
		h: h(EINSPEISUNG)
	};
	const haushalt: Knoten = {
		id: 'Haushalt',
		wert: HAUSHALT,
		farbe: FARBE.haushalt,
		glow: 'rgb(61 122 159 / 0.18)',
		x: X_Z,
		y: einsp.h + G,
		w: ZW,
		h: h(HAUSHALT)
	};
	const heizung: Knoten = {
		id: 'Heizung',
		wert: HEIZUNG,
		farbe: FARBE.heizung,
		glow: 'rgb(217 123 41 / 0.2)',
		x: X_Z,
		y: haushalt.y + haushalt.h + G,
		w: ZW,
		h: h(HEIZUNG)
	};
	const wasser: Knoten = {
		id: 'Wasser',
		wert: WASSER,
		farbe: FARBE.wasser,
		glow: 'rgb(95 155 189 / 0.18)',
		x: X_Z,
		y: heizung.y + heizung.h + G,
		w: ZW,
		h: h(WASSER)
	};

	// Haus als Hub, auf Höhe der Verbraucher
	const haus: Knoten = {
		id: 'Haus',
		wert: VERBRAUCH_HAUS,
		farbe: FARBE.haus,
		glow: 'rgb(47 91 120 / 0.22)',
		x: X_H,
		y: haushalt.y,
		w: HW,
		h: h(VERBRAUCH_HAUS)
	};

	// Anschlusspunkte (Slots) auf PV und Haus
	const pvSlotHaus = pv.y + h(EINSPEISUNG);
	const pvSlotSpeicher = pvSlotHaus + h(PV_DIREKT);
	const hausSlotPv = haus.y;
	const hausSlotSpeicher = hausSlotPv + h(PV_DIREKT);
	const hausSlotNetz = hausSlotSpeicher + h(BATTERIE_ENTLADUNG);

	// Speicher: mittig im Kanal zwischen dem PV-Strom ins Haus (oben) und dem Netzstrom (unten)
	const kanalOben = (pvSlotHaus + h(PV_DIREKT) + hausSlotPv + h(PV_DIREKT)) / 2;
	const kanalUnten = (netz.y + hausSlotNetz) / 2;
	const speicher: Knoten = {
		id: 'Speicher',
		wert: BATTERIE_LADUNG,
		farbe: FARBE.speicher,
		glow: 'rgb(122 168 58 / 0.22)',
		x: X_S,
		y: (kanalOben + kanalUnten) / 2 - h(BATTERIE_LADUNG) / 2,
		w: SW,
		h: h(BATTERIE_LADUNG)
	};

	const knoten: Record<string, Knoten> = Object.fromEntries(
		[pv, netz, speicher, haus, einsp, haushalt, heizung, wasser].map((n) => [n.id, n])
	);

	// ── Ströme ──────────────────────────────────────────────────────
	type Strom = { id: string; von: string; nach: string; wert: number; x0: number; x1: number; y0: number; y1: number };

	const ströme: Strom[] = [
		{ von: 'PV', nach: 'Einspeisung', wert: EINSPEISUNG, x0: X_Q + NW, x1: X_Z, y0: pv.y, y1: einsp.y },
		{ von: 'PV', nach: 'Haus', wert: PV_DIREKT, x0: X_Q + NW, x1: X_H, y0: pvSlotHaus, y1: hausSlotPv },
		{ von: 'PV', nach: 'Speicher', wert: BATTERIE_LADUNG, x0: X_Q + NW, x1: X_S, y0: pvSlotSpeicher, y1: speicher.y },
		{ von: 'Netzbezug', nach: 'Haus', wert: NETZBEZUG, x0: X_Q + NW, x1: X_H, y0: netz.y, y1: hausSlotNetz },
		{ von: 'Speicher', nach: 'Haus', wert: BATTERIE_ENTLADUNG, x0: X_S + SW, x1: X_H, y0: speicher.y, y1: hausSlotSpeicher },
		{ von: 'Haus', nach: 'Haushalt', wert: HAUSHALT, x0: X_H + HW, x1: X_Z, y0: haus.y, y1: haushalt.y },
		{ von: 'Haus', nach: 'Heizung', wert: HEIZUNG, x0: X_H + HW, x1: X_Z, y0: haus.y + h(HAUSHALT), y1: heizung.y },
		{ von: 'Haus', nach: 'Wasser', wert: WASSER, x0: X_H + HW, x1: X_Z, y0: haus.y + h(HAUSHALT + HEIZUNG), y1: wasser.y }
	].map((s) => ({ ...s, id: `${s.von}>${s.nach}` }));

	// Band mit weicher S-Kurve zwischen zwei Anschlusspunkten
	function band(s: Strom): string {
		const b = h(s.wert);
		const xm = (s.x0 + s.x1) / 2;
		const [a0, a1, c0, c1] = [r1(s.y0), r1(s.y1), r1(s.y0 + b), r1(s.y1 + b)];
		return `M${s.x0},${a0} C${xm},${a0} ${xm},${a1} ${s.x1},${a1} L${s.x1},${c1} C${xm},${c1} ${xm},${c0} ${s.x0},${c0} Z`;
	}

	// ── Details bei Hover/Tippen (ersetzt den Autarkie-Wert in der Kopfzeile) ──
	const texte: Record<string, string> = {
		PV: `PV · ${fmt(PV_ERZEUGT)} erzeugt`,
		Netzbezug: `Netzbezug · ${fmt(NETZBEZUG)}`,
		Speicher: `Speicher · ↓${fmt(BATTERIE_LADUNG)} ↑${fmt(BATTERIE_ENTLADUNG)} · ${fmt(BATTERIE_VERLUST)} Verlust`,
		Haus: `Haus · ${fmt(VERBRAUCH_HAUS)} Verbrauch`,
		Einspeisung: `Einspeisung · ${fmt(EINSPEISUNG)}`,
		Haushalt: `Haushalt · ${fmt(HAUSHALT)}`,
		Heizung: `Heizung · ${fmt(HEIZUNG)}`,
		Wasser: `Wasser · ${fmt(WASSER)}`
	};
	for (const s of ströme) {
		const anteil = Math.round((s.wert / knoten[s.von].wert) * 100);
		texte[s.id] = `${s.von} → ${s.nach} · ${fmt(s.wert)}${anteil < 100 ? ` · ${anteil} %` : ''}`;
	}

	// ── Interaktion: Maus = Hover, Touch = Tippen (nochmal tippen oder daneben = zurück) ──
	let aktiv = $state<string | null>(null);
	const betreten = (e: PointerEvent, id: string) => {
		if (e.pointerType === 'mouse') aktiv = id;
	};
	const verlassen = (e: PointerEvent) => {
		if (e.pointerType === 'mouse') aktiv = null;
	};
	const tippen = (e: PointerEvent, id: string) => {
		if (e.pointerType !== 'mouse') aktiv = aktiv === id ? null : id;
	};

	// Ströme des aktiven Elements leuchten, der Rest tritt zurück
	function deckkraft(s: Strom): number {
		if (!aktiv) return 0.54;
		return aktiv === s.id || aktiv === s.von || aktiv === s.nach ? 0.88 : 0.16;
	}
</script>

<!-- Knotenelement: dezenter Glow, Glas-Verlauf, Name (Hellgrau) und Zahl (Weiß) -->
{#snippet imRechteck(n: Knoten)}
	{@const xc = r1(n.x + n.w / 2)}
	{@const yc = r1(n.y + n.h / 2)}
	{@const zweizeilig = n.h >= 22}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<g
		class="cursor-pointer"
		filter="url(#node-glow)"
		onpointerenter={(e) => betreten(e, n.id)}
		onpointerleave={verlassen}
		onpointerdown={(e) => tippen(e, n.id)}
	>
		<rect x={n.x} y={r1(n.y)} width={n.w} height={r1(n.h)} rx="5" fill={n.glow} />
		<rect
			x={n.x}
			y={r1(n.y)}
			width={n.w}
			height={r1(n.h)}
			rx="4"
			fill="url(#glas-{n.id})"
			stroke="rgb(255 255 255 / 0.24)"
			stroke-width="0.7"
		/>
		<rect x={n.x} y={r1(n.y)} width={n.w} height={r1(n.h)} rx="4" fill={RECHTECK_SCHLEIER} />
		{#if zweizeilig}
			<text
				x={xc}
				y={r1(yc - 5.5)}
				text-anchor="middle"
				dominant-baseline="central"
				fill={TEXT_HELLGRAU}
				class="text-[9.5px] font-normal"
			>
				{n.id}
			</text>
			<text
				x={xc}
				y={r1(yc + 5.5)}
				text-anchor="middle"
				dominant-baseline="central"
				fill={TEXT_WEISS}
				class="text-[11px] font-semibold tabular-nums"
			>
				{fmt(n.wert)}
			</text>
		{:else}
			<text
				x={xc}
				y={yc}
				text-anchor="middle"
				dominant-baseline="central"
				class="text-[9px] tabular-nums"
			>
				<tspan fill={TEXT_HELLGRAU} class="font-normal">{n.id}</tspan>
				<tspan fill={TEXT_WEISS} class="font-semibold" dx="3">{fmt(n.wert)}</tspan>
			</text>
		{/if}
	</g>
{/snippet}

<!-- Ohne Kartenrahmen, Überschrift wie bei Zähler, Monat und Jahr. -->
<section class="relative flex max-h-full min-h-0 w-full flex-col gap-3 px-1 py-2">
	<div class="flex shrink-0 items-center justify-between gap-3">
		<h2 class="shrink-0 text-xs font-light tracking-[0.22em] text-cream-300 uppercase">
			Energiefluss<span class="ml-2 tracking-normal text-cream-300/50 normal-case">kWh</span>
		</h2>
		<span class="min-w-0 truncate text-xs font-light text-cream-300/70 tabular-nums">
			{#if aktiv}
				{texte[aktiv]}
			{:else}
				Autarkie
				<span class="ml-1 font-semibold text-leaf-500">{AUTARKIEGRAD} %</span>
			{/if}
		</span>
	</div>

	<div class="relative mx-auto aspect-[360/196] min-h-24 w-full max-w-[26rem] shrink">
		<svg
			viewBox="0 0 {B} {H}"
			class="h-full w-full select-none"
			role="img"
			aria-label="Energiefluss: PV {fmt(PV_ERZEUGT)} kWh und Netzbezug {fmt(NETZBEZUG)} kWh fließen über Speicher und Haus in Einspeisung, Haushalt, Heizung und Wasser."
		>
			<defs>
				<filter id="node-glow" x="-18%" y="-18%" width="136%" height="136%">
					<feGaussianBlur stdDeviation="2.4" result="blur" />
					<feMerge>
						<feMergeNode in="blur" />
						<feMergeNode in="SourceGraphic" />
					</feMerge>
				</filter>

				<filter id="band-glow" x="-8%" y="-16%" width="116%" height="132%">
					<feGaussianBlur stdDeviation="1.4" result="blur" />
					<feMerge>
						<feMergeNode in="blur" />
						<feMergeNode in="SourceGraphic" />
					</feMerge>
				</filter>

				{#each Object.values(knoten) as n (n.id)}
					<linearGradient id="glas-{n.id}" x1="0" y1="0" x2="1" y2="1">
						<stop offset="0" stop-color={n.farbe} stop-opacity="0.95" />
						<stop offset="1" stop-color={n.farbe} stop-opacity="0.62" />
					</linearGradient>
				{/each}

				{#each ströme as s, i (s.id)}
					<linearGradient id="ef-{i}" gradientUnits="userSpaceOnUse" x1={s.x0} x2={s.x1} y1="0" y2="0">
						<stop offset="0" stop-color={knoten[s.von].farbe} stop-opacity="0.95" />
						<stop offset="0.52" stop-color={knoten[s.von].farbe} stop-opacity="0.58" />
						<stop offset="1" stop-color={knoten[s.nach].farbe} stop-opacity="0.92" />
					</linearGradient>
				{/each}
			</defs>

			<!-- Hintergrund: Tippen daneben setzt die Auswahl zurück -->
			<rect role="button" tabindex="0" width={B} height={H} fill="transparent" onpointerdown={() => (aktiv = null)} />

			<!-- Ströme (ohne Pfeile und ohne Mittellinien, mit dezentem Glas-Glow) -->
			<g filter="url(#band-glow)">
				{#each ströme as s, i (s.id)}
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<path
						d={band(s)}
						fill="url(#ef-{i})"
						class="cursor-pointer transition-[fill-opacity] duration-200 motion-reduce:transition-none"
						style="fill-opacity: {deckkraft(s)}"
						onpointerenter={(e) => betreten(e, s.id)}
						onpointerleave={verlassen}
						onpointerdown={(e) => tippen(e, s.id)}
					>
						<title>{texte[s.id]} kWh</title>
					</path>
				{/each}
			</g>

			<!-- Quellen (links) und Senken (rechts) -->
			{#each [pv, netz] as n (n.id)}
				{@render imRechteck(n)}
			{/each}
			{#each [einsp, haushalt, heizung, wasser] as n (n.id)}
				{@render imRechteck(n)}
			{/each}

			<!-- Speicher: Block mit Batterie-Symbol und Ladungsmenge -->
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<g
				class="cursor-pointer"
				filter="url(#node-glow)"
				onpointerenter={(e) => betreten(e, 'Speicher')}
				onpointerleave={verlassen}
				onpointerdown={(e) => tippen(e, 'Speicher')}
			>
				<rect x={speicher.x} y={r1(speicher.y)} width={speicher.w} height={r1(speicher.h)} rx="5" fill={speicher.glow} />
				<rect
					x={speicher.x}
					y={r1(speicher.y)}
					width={speicher.w}
					height={r1(speicher.h)}
					rx="4"
					fill="url(#glas-Speicher)"
					stroke="rgb(255 255 255 / 0.24)"
					stroke-width="0.7"
				/>
				<rect x={speicher.x} y={r1(speicher.y)} width={speicher.w} height={r1(speicher.h)} rx="4" fill={RECHTECK_SCHLEIER} />
				<g transform="translate({speicher.x + 6} {r1(speicher.y + speicher.h / 2 - 4.5)})">
					<rect width="12" height="9" rx="1.5" fill="none" stroke={TEXT_HELLGRAU} stroke-width="1.4" />
					<rect x="13" y="2.8" width="1.8" height="3.4" rx="0.5" fill={TEXT_HELLGRAU} />
				</g>
				<text
					x={speicher.x + 24}
					y={r1(speicher.y + speicher.h / 2)}
					dominant-baseline="central"
					fill={TEXT_WEISS}
					class="text-[12px] font-semibold tabular-nums"
				>
					{fmt(BATTERIE_LADUNG)}
				</text>
			</g>

			<!-- Haus: breiterer Block mit waagerechtem Text und Zahl untereinander -->
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<g
				class="cursor-pointer"
				filter="url(#node-glow)"
				onpointerenter={(e) => betreten(e, 'Haus')}
				onpointerleave={verlassen}
				onpointerdown={(e) => tippen(e, 'Haus')}
			>
				<rect x={haus.x} y={r1(haus.y)} width={haus.w} height={r1(haus.h)} rx="5" fill={haus.glow} />
				<rect
					x={haus.x}
					y={r1(haus.y)}
					width={haus.w}
					height={r1(haus.h)}
					rx="4"
					fill="url(#glas-Haus)"
					stroke="rgb(255 255 255 / 0.28)"
					stroke-width="0.7"
				/>
				{#if haus.h >= 24}
					{@const hxc = r1(haus.x + haus.w / 2)}
					{@const hyc = r1(haus.y + haus.h / 2)}
					<text
						x={hxc}
						y={r1(hyc - 6)}
						text-anchor="middle"
						dominant-baseline="central"
						fill={TEXT_HELLGRAU}
						class="text-[10px] font-normal"
					>
						Haus
					</text>
					<text
						x={hxc}
						y={r1(hyc + 6)}
						text-anchor="middle"
						dominant-baseline="central"
						fill={TEXT_WEISS}
						class="text-[11.5px] font-semibold tabular-nums"
					>
						{fmt(VERBRAUCH_HAUS)}
					</text>
				{/if}
			</g>
		</svg>
	</div>
</section>

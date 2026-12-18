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
		netz: '#6f7c87', // Dezent gräulich (Bezug und Einspeisung)
		speicher: '#7aa83a', // --color-leaf-500
		haus: '#2f5b78', // --color-ink-blue
		haushalt: '#6aa84f', // Grün wie im Zielbild
		heizung: '#d97b29', // Orange wie im Zielbild
		wasser: '#4e8cb5' // Blau wie im Zielbild
	};
	const TEXT_HELLGRAU = '#e5e7eb';
	const TEXT_WEISS = '#ffffff';
	const RECHTECK_SCHLEIER = 'rgb(0 0 0 / 0.18)';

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

	// Eine einzige Skala (px je kWh) für alle Knoten und Ströme
	const k = Math.min((H - G_QUELLE) / ZUFLUSS, (H - 3 * G) / (EINSPEISUNG + VERBRAUCH_HAUS));
	const h = (v: number) => v * k;

	// Separater Skalierungsfaktor für die Bandbreiten der Verbindungen (1 = volle Höhe, < 1 = proportional schmaler)
	const STROM_FAKTOR = 0.72;
	const hStrom = (v: number) => h(v) * STROM_FAKTOR;

	type Knoten = {
		id: string;
		wert: number;
		farbe: string;
		outlineGlow: string;
		x: number;
		y: number;
		w: number;
		h: number;
	};

	const pv: Knoten = {
		id: 'PV',
		wert: PV_ERZEUGT,
		farbe: FARBE.pv,
		outlineGlow: '#ff9d66',
		x: X_Q,
		y: 0,
		w: NW,
		h: h(PV_ERZEUGT)
	};
	const netz: Knoten = {
		id: 'Netzbezug',
		wert: NETZBEZUG,
		farbe: FARBE.netz,
		outlineGlow: '#b4c0ca',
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
		outlineGlow: '#b4c0ca',
		x: X_Z,
		y: 0,
		w: ZW,
		h: h(EINSPEISUNG)
	};
	const haushalt: Knoten = {
		id: 'Haushalt',
		wert: HAUSHALT,
		farbe: FARBE.haushalt,
		outlineGlow: '#a6dc8b',
		x: X_Z,
		y: einsp.h + G,
		w: ZW,
		h: h(HAUSHALT)
	};
	const heizung: Knoten = {
		id: 'Heizung',
		wert: HEIZUNG,
		farbe: FARBE.heizung,
		outlineGlow: '#ffb169',
		x: X_Z,
		y: haushalt.y + haushalt.h + G,
		w: ZW,
		h: h(HEIZUNG)
	};
	const wasser: Knoten = {
		id: 'Wasser',
		wert: WASSER,
		farbe: FARBE.wasser,
		outlineGlow: '#95c8e8',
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
		outlineGlow: '#78b2d6',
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
		outlineGlow: '#b8e07c',
		x: X_S,
		y: (kanalOben + kanalUnten) / 2 - h(BATTERIE_LADUNG) / 2,
		w: SW,
		h: h(BATTERIE_LADUNG)
	};

	const knoten: Record<string, Knoten> = Object.fromEntries(
		[pv, netz, speicher, haus, einsp, haushalt, heizung, wasser].map((n) => [n.id, n])
	);

	// Hilfsfunktion: zentriert ein schmaleres Band innerhalb seines Slots
	const zentriert = (slotY: number, slotHoehe: number, bandHoehe: number) =>
		slotY + (slotHoehe - bandHoehe) / 2;

	// ── Ströme ──────────────────────────────────────────────────────
	type Strom = {
		id: string;
		von: string;
		nach: string;
		wert: number;
		x0: number;
		x1: number;
		y0: number;
		y1: number;
		bandH: number;
	};

	const ströme: Strom[] = [
		{
			von: 'PV',
			nach: 'Einspeisung',
			wert: EINSPEISUNG,
			x0: X_Q + NW,
			x1: X_Z,
			y0: zentriert(pv.y, h(EINSPEISUNG), hStrom(EINSPEISUNG)),
			y1: zentriert(einsp.y, h(EINSPEISUNG), hStrom(EINSPEISUNG)),
			bandH: hStrom(EINSPEISUNG)
		},
		{
			von: 'PV',
			nach: 'Haus',
			wert: PV_DIREKT,
			x0: X_Q + NW,
			x1: X_H,
			y0: zentriert(pvSlotHaus, h(PV_DIREKT), hStrom(PV_DIREKT)),
			y1: zentriert(hausSlotPv, h(PV_DIREKT), hStrom(PV_DIREKT)),
			bandH: hStrom(PV_DIREKT)
		},
		{
			von: 'PV',
			nach: 'Speicher',
			wert: BATTERIE_LADUNG,
			x0: X_Q + NW,
			x1: X_S,
			y0: zentriert(pvSlotSpeicher, h(BATTERIE_LADUNG), hStrom(BATTERIE_LADUNG)),
			y1: zentriert(speicher.y, h(BATTERIE_LADUNG), hStrom(BATTERIE_LADUNG)),
			bandH: hStrom(BATTERIE_LADUNG)
		},
		{
			von: 'Netzbezug',
			nach: 'Haus',
			wert: NETZBEZUG,
			x0: X_Q + NW,
			x1: X_H,
			y0: zentriert(netz.y, h(NETZBEZUG), hStrom(NETZBEZUG)),
			y1: zentriert(hausSlotNetz, h(NETZBEZUG), hStrom(NETZBEZUG)),
			bandH: hStrom(NETZBEZUG)
		},
		{
			von: 'Speicher',
			nach: 'Haus',
			wert: BATTERIE_ENTLADUNG,
			x0: X_S + SW,
			x1: X_H,
			y0: zentriert(speicher.y, h(BATTERIE_ENTLADUNG), hStrom(BATTERIE_ENTLADUNG)),
			y1: zentriert(hausSlotSpeicher, h(BATTERIE_ENTLADUNG), hStrom(BATTERIE_ENTLADUNG)),
			bandH: hStrom(BATTERIE_ENTLADUNG)
		},
		{
			von: 'Haus',
			nach: 'Haushalt',
			wert: HAUSHALT,
			x0: X_H + HW,
			x1: X_Z,
			y0: zentriert(haus.y, h(HAUSHALT), hStrom(HAUSHALT)),
			y1: zentriert(haushalt.y, h(HAUSHALT), hStrom(HAUSHALT)),
			bandH: hStrom(HAUSHALT)
		},
		{
			von: 'Haus',
			nach: 'Heizung',
			wert: HEIZUNG,
			x0: X_H + HW,
			x1: X_Z,
			y0: zentriert(haus.y + h(HAUSHALT), h(HEIZUNG), hStrom(HEIZUNG)),
			y1: zentriert(heizung.y, h(HEIZUNG), hStrom(HEIZUNG)),
			bandH: hStrom(HEIZUNG)
		},
		{
			von: 'Haus',
			nach: 'Wasser',
			wert: WASSER,
			x0: X_H + HW,
			x1: X_Z,
			y0: zentriert(haus.y + h(HAUSHALT + HEIZUNG), h(WASSER), hStrom(WASSER)),
			y1: zentriert(wasser.y, h(WASSER), hStrom(WASSER)),
			bandH: hStrom(WASSER)
		}
	].map((s) => ({ ...s, id: `${s.von}>${s.nach}` }));

	// Band mit weicher S-Kurve zwischen zwei Anschlusspunkten
	function band(s: Strom): string {
		const b = s.bandH;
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

	// Ströme des aktiven Elements leuchten, der Rest tritt zurück (im Hintergrund abgedunkelt)
	function deckkraft(s: Strom): number {
		if (!aktiv) return 0.54;
		return aktiv === s.id || aktiv === s.von || aktiv === s.nach ? 0.88 : 0.14;
	}
</script>

<!-- Knotenelement: Glas-Verlauf + leicht leuchtende Outline-Kante -->
{#snippet imRechteck(n: Knoten)}
	{@const xc = r1(n.x + n.w / 2)}
	{@const yc = r1(n.y + n.h / 2)}
	{@const zweizeilig = n.h >= 22}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<g
		class="cursor-pointer"
		onpointerenter={(e) => betreten(e, n.id)}
		onpointerleave={verlassen}
		onpointerdown={(e) => tippen(e, n.id)}
	>
		<!-- Sanfter äußerer Glow um die Outline -->
		<rect
			x={n.x}
			y={r1(n.y)}
			width={n.w}
			height={r1(n.h)}
			rx="4"
			fill="none"
			stroke={n.outlineGlow}
			stroke-width="1.6"
			stroke-opacity="0.35"
			filter="url(#outline-glow)"
		/>
		<!-- Füllung -->
		<rect x={n.x} y={r1(n.y)} width={n.w} height={r1(n.h)} rx="4" fill="url(#glas-{n.id})" />
		<rect x={n.x} y={r1(n.y)} width={n.w} height={r1(n.h)} rx="4" fill={RECHTECK_SCHLEIER} />
		<!-- Scharfe Outline-Kante -->
		<rect
			x={n.x}
			y={r1(n.y)}
			width={n.w}
			height={r1(n.h)}
			rx="4"
			fill="none"
			stroke={n.outlineGlow}
			stroke-width="0.9"
			stroke-opacity="0.88"
		/>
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
				<filter id="outline-glow" x="-25%" y="-25%" width="150%" height="150%">
					<feGaussianBlur stdDeviation="1.8" />
				</filter>

				<filter id="band-edge-glow" x="-10%" y="-20%" width="120%" height="140%">
					<feGaussianBlur stdDeviation="1.2" />
				</filter>

				{#each Object.values(knoten) as n (n.id)}
					<linearGradient id="glas-{n.id}" x1="0" y1="0" x2="1" y2="1">
						<stop offset="0" stop-color={n.farbe} stop-opacity="0.96" />
						<stop offset="1" stop-color={n.farbe} stop-opacity="0.68" />
					</linearGradient>
				{/each}

				{#each ströme as s, i (s.id)}
					<linearGradient id="ef-{i}" gradientUnits="userSpaceOnUse" x1={s.x0} x2={s.x1} y1="0" y2="0">
						<stop offset="0" stop-color={knoten[s.von].farbe} stop-opacity="0.92" />
						<stop offset="0.5" stop-color={knoten[s.von].farbe} stop-opacity="0.62" />
						<stop offset="1" stop-color={knoten[s.nach].farbe} stop-opacity="0.9" />
					</linearGradient>

					<linearGradient id="ef-stroke-{i}" gradientUnits="userSpaceOnUse" x1={s.x0} x2={s.x1} y1="0" y2="0">
						<stop offset="0" stop-color={knoten[s.von].outlineGlow} stop-opacity="0.72" />
						<stop offset="1" stop-color={knoten[s.nach].outlineGlow} stop-opacity="0.72" />
					</linearGradient>
				{/each}
			</defs>

			<!-- Hintergrund: Tippen daneben setzt die Auswahl zurück -->
			<rect role="button" tabindex="0" width={B} height={H} fill="transparent" onpointerdown={() => (aktiv = null)} />

			<!-- Ströme (kräftigere Farbverläufe im Hintergrund, mit dünner, leicht leuchtender Outline) -->
			<g>
				{#each ströme as s, i (s.id)}
					{@const aktivStrom = !aktiv || aktiv === s.id || aktiv === s.von || aktiv === s.nach}
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<g
						class="cursor-pointer transition-opacity duration-200 motion-reduce:transition-none"
						opacity={aktivStrom ? 1 : 0.28}
						onpointerenter={(e) => betreten(e, s.id)}
						onpointerleave={verlassen}
						onpointerdown={(e) => tippen(e, s.id)}
					>
						<path
							d={band(s)}
							fill="none"
							stroke="url(#ef-stroke-{i})"
							stroke-width="1.3"
							filter="url(#band-edge-glow)"
						/>
						<path
							d={band(s)}
							fill="url(#ef-{i})"
							stroke="url(#ef-stroke-{i})"
							stroke-width="0.75"
							style="fill-opacity: {deckkraft(s)}"
						>
							<title>{texte[s.id]} kWh</title>
						</path>
					</g>
				{/each}
			</g>

			<!-- Quellen (links) und Senken (rechts) -->
			{#each [pv, netz] as n (n.id)}
				{@render imRechteck(n)}
			{/each}
			{#each [einsp, haushalt, heizung, wasser] as n (n.id)}
				{@render imRechteck(n)}
			{/each}

			<!-- Speicher: Block mit halbvollem Batterie-Symbol und Ladungsmenge -->
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<g
				class="cursor-pointer"
				onpointerenter={(e) => betreten(e, 'Speicher')}
				onpointerleave={verlassen}
				onpointerdown={(e) => tippen(e, 'Speicher')}
			>
				<rect
					x={speicher.x}
					y={r1(speicher.y)}
					width={speicher.w}
					height={r1(speicher.h)}
					rx="4"
					fill="none"
					stroke={speicher.outlineGlow}
					stroke-width="1.6"
					stroke-opacity="0.35"
					filter="url(#outline-glow)"
				/>
				<rect x={speicher.x} y={r1(speicher.y)} width={speicher.w} height={r1(speicher.h)} rx="4" fill="url(#glas-Speicher)" />
				<rect x={speicher.x} y={r1(speicher.y)} width={speicher.w} height={r1(speicher.h)} rx="4" fill={RECHTECK_SCHLEIER} />
				<rect
					x={speicher.x}
					y={r1(speicher.y)}
					width={speicher.w}
					height={r1(speicher.h)}
					rx="4"
					fill="none"
					stroke={speicher.outlineGlow}
					stroke-width="0.9"
					stroke-opacity="0.88"
				/>
				<!-- Halbvolle Batterie -->
				<g transform="translate({speicher.x + 6} {r1(speicher.y + speicher.h / 2 - 4.5)})">
					<rect width="12" height="9" rx="1.5" fill="none" stroke={TEXT_HELLGRAU} stroke-width="1.3" />
					<rect x="1.6" y="1.6" width="5.2" height="5.8" rx="0.6" fill={TEXT_WEISS} />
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
				onpointerenter={(e) => betreten(e, 'Haus')}
				onpointerleave={verlassen}
				onpointerdown={(e) => tippen(e, 'Haus')}
			>
				<rect
					x={haus.x}
					y={r1(haus.y)}
					width={haus.w}
					height={r1(haus.h)}
					rx="4"
					fill="none"
					stroke={haus.outlineGlow}
					stroke-width="1.6"
					stroke-opacity="0.35"
					filter="url(#outline-glow)"
				/>
				<rect x={haus.x} y={r1(haus.y)} width={haus.w} height={r1(haus.h)} rx="4" fill="url(#glas-Haus)" />
				<rect
					x={haus.x}
					y={r1(haus.y)}
					width={haus.w}
					height={r1(haus.h)}
					rx="4"
					fill="none"
					stroke={haus.outlineGlow}
					stroke-width="0.9"
					stroke-opacity="0.88"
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
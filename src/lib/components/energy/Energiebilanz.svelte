
<!-- src/lib/components/energy/Energiefluss.svelte -->
<script>
	// @ts-ignore
	// ============================================================
	// ENERGIEBILANZ – kWh/Jahr
	// ============================================================

	const PV_ERZEUGT = 10800;
	const EINSPEISUNG = 7300;
	const NETZBEZUG = 3725;

	const BATTERIE_LADUNG = 1500;
	const BATTERIE_VERLUST = Math.round(BATTERIE_LADUNG * 0.15);
	const BATTERIE_ENTLADUNG = BATTERIE_LADUNG - BATTERIE_VERLUST;

	const PV_DIREKT = PV_ERZEUGT - BATTERIE_LADUNG - EINSPEISUNG;

	const VERBRAUCH_HAUS =
		PV_DIREKT + BATTERIE_ENTLADUNG + NETZBEZUG;

	const HAUSHALT = Math.round(VERBRAUCH_HAUS * 0.35);
	const HEIZUNG = Math.round(VERBRAUCH_HAUS * 0.48);
	const WASSER = VERBRAUCH_HAUS - HAUSHALT - HEIZUNG;

	const VERBRAUCH_SUM = HAUSHALT + HEIZUNG + WASSER;

	const AUTARKIEGRAD = Math.round(
		((VERBRAUCH_HAUS - NETZBEZUG) / VERBRAUCH_HAUS) * 100
	);

	const fmt = (v) =>
		v.toLocaleString('de-DE', { maximumFractionDigits: 0 });

	const r1 = (v) => Math.round(v * 10) / 10;

	// ============================================================
	// FARBEN
	// ============================================================

	const FARBE = {
		pv: '#e2672f',
		netz: '#77838e',
		speicher: '#7aa83a',
		haus: '#315f7d',
		haushalt: '#6aa84f',
		heizung: '#d97b29',
		wasser: '#4e8cb5'
	};

	const TEXT_HELL = '#dce3e8';
	const TEXT_WEISS = '#ffffff';

	// ============================================================
	// SVG-GEOMETRIE
	// ============================================================

	const B = 360;
	const H = 216;

	const GAP = 6;
	const GAP_QUELLE = 20;
	const MIN_KNOTEN_H = 28;

	// Knotenbreiten
	const NW = 50;
	const SW = 58;
	const HW = 48;
	const ZW = 58;

	// X-Positionen
	const X_Q = 2;
	const X_S = 82;
	const X_H = 178;
	const X_Z = B - ZW - 1;

	// ============================================================
	// SKALIERUNG
	// Eine gemeinsame Energieskala für alle Knoten.
	// ============================================================

	const ZUFLUSS = PV_ERZEUGT + NETZBEZUG;

	const k = Math.min(
		(H - GAP_QUELLE) / ZUFLUSS,
		(H - 3 * GAP) / (EINSPEISUNG + VERBRAUCH_HAUS)
	);

	const h = (wert) => wert * k;

	// Bänder bewusst schmaler als die zugehörigen Knoten-Slots.
	const STROM_FAKTOR = 0.45;

	const hStrom = (wert) => h(wert) * STROM_FAKTOR;

	// ============================================================
	// KNOTEN
	// ============================================================

	const erstelleKnoten = (
		id,
		wert,
		farbe,
		x,
		y,
		w,
		h,
		outlineGlow = farbe
	) => ({
		id,
		wert,
		farbe,
		outlineGlow,
		x,
		y,
		w,
		h
	});

	// Quellen links
	const pvH = Math.max(h(PV_ERZEUGT), MIN_KNOTEN_H);
	const netzH = Math.min(
		Math.max(h(NETZBEZUG), MIN_KNOTEN_H),
		H - pvH - GAP_QUELLE
	);

	const pv = erstelleKnoten(
		'PV',
		PV_ERZEUGT,
		FARBE.pv,
		X_Q,
		0,
		NW,
		pvH,
		'#ffad7e'
	);

	const netz = erstelleKnoten(
		'Netzbezug',
		NETZBEZUG,
		FARBE.netz,
		X_Q,
		H - netzH,
		NW,
		netzH,
		'#b5c0ca'
	);

	// Senken rechts
	const rechteWerte = [
		{ id: 'Einspeisung', wert: EINSPEISUNG, farbe: FARBE.netz },
		{ id: 'Haushalt', wert: HAUSHALT, farbe: FARBE.haushalt },
		{ id: 'Heizung', wert: HEIZUNG, farbe: FARBE.heizung },
		{ id: 'Wasser', wert: WASSER, farbe: FARBE.wasser }
	];

	const rohHoehen = rechteWerte.map((n) =>
		Math.max(h(n.wert), MIN_KNOTEN_H)
	);

	const rohSumme = rohHoehen.reduce((a, b) => a + b, 0);

	const rechteSkalierung =
		rohSumme + 3 * GAP > H
			? (H - 3 * GAP) / rohSumme
			: 1;

	const rechteKnoten = [];
	let rechteY = 0;

	rechteWerte.forEach((n, i) => {
		const knotenH = rohHoehen[i] * rechteSkalierung;

		rechteKnoten.push(
			erstelleKnoten(
				n.id,
				n.wert,
				n.farbe,
				X_Z,
				rechteY,
				ZW,
				knotenH,
				n.farbe
			)
		);

		rechteY += knotenH + GAP;
	});

	const [einsp, haushalt, heizung, wasser] = rechteKnoten;

	// Haus als zentraler Verteiler
	const hausH = Math.min(
		Math.max(h(VERBRAUCH_HAUS), MIN_KNOTEN_H + 8),
		H - haushalt.y
	);

	const haus = erstelleKnoten(
		'Haus',
		VERBRAUCH_HAUS,
		FARBE.haus,
		X_H,
		haushalt.y,
		HW,
		hausH,
		'#78b2d6'
	);

	// ============================================================
	// ANSCHLUSSPUNKTE
	//
	// Die Slots entsprechen den tatsächlichen Energiemengen.
	// Die sichtbaren Bänder werden innerhalb dieser Slots zentriert.
	// ============================================================

	// PV-Ausgänge
	const pvSlotEinspH = (EINSPEISUNG / PV_ERZEUGT) * pv.h;
	const pvSlotHausH = (PV_DIREKT / PV_ERZEUGT) * pv.h;
	const pvSlotSpeicherH = (BATTERIE_LADUNG / PV_ERZEUGT) * pv.h;

	const pvSlotEinspY = pv.y;
	const pvSlotHausY = pvSlotEinspY + pvSlotEinspH;
	const pvSlotSpeicherY = pvSlotHausY + pvSlotHausH;

	// Haus-Eingänge
	const hausSlotPvH = (PV_DIREKT / VERBRAUCH_HAUS) * haus.h;
	const hausSlotSpeicherH =
		(BATTERIE_ENTLADUNG / VERBRAUCH_HAUS) * haus.h;
	const hausSlotNetzH = (NETZBEZUG / VERBRAUCH_HAUS) * haus.h;

	const hausSlotPvY = haus.y;
	const hausSlotSpeicherY = hausSlotPvY + hausSlotPvH;
	const hausSlotNetzY = hausSlotSpeicherY + hausSlotSpeicherH;

	// Haus-Ausgänge
	const hausSlotHaushaltH = (HAUSHALT / VERBRAUCH_SUM) * haus.h;
	const hausSlotHeizungH = (HEIZUNG / VERBRAUCH_SUM) * haus.h;
	const hausSlotWasserH = (WASSER / VERBRAUCH_SUM) * haus.h;

	const hausSlotHaushaltY = haus.y;
	const hausSlotHeizungY = hausSlotHaushaltY + hausSlotHaushaltH;
	const hausSlotWasserY = hausSlotHeizungY + hausSlotHeizungH;

	// ============================================================
	// SPEICHER
	// ============================================================

	const speicherH = Math.max(
		Math.min(h(BATTERIE_LADUNG), 30),
		MIN_KNOTEN_H
	);

	const kanalOben = pvSlotSpeicherY + pvSlotSpeicherH / 2;
	const kanalUnten = netz.y - 16;

	const speicherMinY = pvSlotSpeicherY + 2;
	const speicherMaxY = Math.max(
		speicherMinY,
		H - speicherH - 2
	);

	const speicherY = Math.min(
		Math.max(
			(kanalOben + kanalUnten) / 2 - speicherH / 2,
			speicherMinY
		),
		speicherMaxY
	);

	const speicher = erstelleKnoten(
		'Speicher',
		BATTERIE_LADUNG,
		FARBE.speicher,
		X_S,
		speicherY,
		SW,
		speicherH,
		'#b8dc83'
	);

	// Alle Knoten für den Zugriff über ihre ID
	const knoten = Object.fromEntries(
		[pv, netz, speicher, haus, ...rechteKnoten].map((n) => [
			n.id,
			n
		])
	);

	// ============================================================
	// STROMVERBINDUNGEN
	// ============================================================

	const zentriert = (slotY, slotH, bandH) => {
		const b = Math.min(bandH, slotH);

		return {
			y: slotY + (slotH - b) / 2,
			h: b
		};
	};

	const mkStrom = (
		von,
		nach,
		wert,
		x0,
		x1,
		slot0Y,
		slot0H,
		slot1Y,
		slot1H
	) => {
		const zielH = Math.max(hStrom(wert), 1.5);

		const s0 = zentriert(slot0Y, slot0H, zielH);
		const s1 = zentriert(slot1Y, slot1H, zielH);

		const bandH = Math.min(s0.h, s1.h);

		return {
			id: `${von}>${nach}`,
			von,
			nach,
			wert,
			x0,
			x1,
			y0: s0.y + (s0.h - bandH) / 2,
			y1: s1.y + (s1.h - bandH) / 2,
			bandH
		};
	};

	const stroeme = [
		mkStrom(
			'PV', 'Einspeisung', EINSPEISUNG,
			X_Q + NW, X_Z,
			pvSlotEinspY, pvSlotEinspH,
			einsp.y, einsp.h
		),

		mkStrom(
			'PV', 'Haus', PV_DIREKT,
			X_Q + NW, X_H,
			pvSlotHausY, pvSlotHausH,
			hausSlotPvY, hausSlotPvH
		),

		mkStrom(
			'PV', 'Speicher', BATTERIE_LADUNG,
			X_Q + NW, X_S,
			pvSlotSpeicherY, pvSlotSpeicherH,
			speicher.y, speicher.h
		),

		mkStrom(
			'Netzbezug', 'Haus', NETZBEZUG,
			X_Q + NW, X_H,
			netz.y, netz.h,
			hausSlotNetzY, hausSlotNetzH
		),

		mkStrom(
			'Speicher', 'Haus', BATTERIE_ENTLADUNG,
			X_S + SW, X_H,
			speicher.y, speicher.h,
			hausSlotSpeicherY, hausSlotSpeicherH
		),

		mkStrom(
			'Haus', 'Haushalt', HAUSHALT,
			X_H + HW, X_Z,
			hausSlotHaushaltY, hausSlotHaushaltH,
			haushalt.y, haushalt.h
		),

		mkStrom(
			'Haus', 'Heizung', HEIZUNG,
			X_H + HW, X_Z,
			hausSlotHeizungY, hausSlotHeizungH,
			heizung.y, heizung.h
		),

		mkStrom(
			'Haus', 'Wasser', WASSER,
			X_H + HW, X_Z,
			hausSlotWasserY, hausSlotWasserH,
			wasser.y, wasser.h
		)
	];

	// ============================================================
	// BÉZIER-BÄNDER
	//
	// Symmetrische Ober- und Unterkante.
	// Einstellbare Kurve statt überlagerter Effekte.
	// ============================================================

	function band(s) {
		const b = s.bandH;

		const x0 = s.x0;
		const x1 = s.x1;

		const y0 = s.y0;
		const y1 = s.y1;

		const y0b = y0 + b;
		const y1b = y1 + b;

		const dx = x1 - x0;
		const curve = dx * 0.48;

		return [
			`M ${x0} ${r1(y0)}`,

			`C ${r1(x0 + curve)} ${r1(y0)}`,
			`${r1(x1 - curve)} ${r1(y1)}`,
			`${x1} ${r1(y1)}`,

			`L ${x1} ${r1(y1b)}`,

			`C ${r1(x1 - curve)} ${r1(y1b)}`,
			`${r1(x0 + curve)} ${r1(y0b)}`,
			`${x0} ${r1(y0b)}`,

			'Z'
		].join(' ');
	}

	// ============================================================
	// INTERAKTION UND BESCHRIFTUNGEN
	// ============================================================

	const texte = {
		PV: `PV · ${fmt(PV_ERZEUGT)} kWh erzeugt`,

		Netzbezug: `Netzbezug · ${fmt(NETZBEZUG)} kWh`,

		Speicher:
			`Speicher · ↓${fmt(BATTERIE_LADUNG)} · ↑${fmt(BATTERIE_ENTLADUNG)} · ${fmt(BATTERIE_VERLUST)} Verlust`,

		Haus: `Haus · ${fmt(VERBRAUCH_HAUS)} kWh Verbrauch`,

		Einspeisung: `Einspeisung · ${fmt(EINSPEISUNG)} kWh`,

		Haushalt: `Haushalt · ${fmt(HAUSHALT)} kWh`,

		Heizung: `Heizung · ${fmt(HEIZUNG)} kWh`,

		Wasser: `Wasser · ${fmt(WASSER)} kWh`
	};

	for (const s of stroeme) {
		const anteil = Math.round(
			(s.wert / knoten[s.von].wert) * 100
		);

		texte[s.id] =
			`${s.von} → ${s.nach} · ${fmt(s.wert)} kWh` +
			(anteil < 100 ? ` · ${anteil} %` : '');
	}

	let aktiv = $state(null);

	const betreten = (e, id) => {
		if (e.pointerType === 'mouse') {
			aktiv = id;
		}
	};

	const verlassen = (e) => {
		if (e.pointerType === 'mouse') {
			aktiv = null;
		}
	};

	const tippen = (e, id) => {
		if (e.pointerType !== 'mouse') {
			aktiv = aktiv === id ? null : id;
		}
	};

	function deckkraft(s) {
		if (!aktiv) return 0.44;

		if (
			aktiv === s.id ||
			aktiv === s.von ||
			aktiv === s.nach
		) {
			return 0.92;
		}

		return 0.12;
	}
</script>

<!-- ============================================================
     KNOTEN-SNIPPET
     ============================================================ -->

{#snippet imRechteck(n)}
	{@const xc = r1(n.x + n.w / 2)}
	{@const yc = r1(n.y + n.h / 2)}

	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<g
		class="cursor-pointer"
		onpointerenter={(e) => betreten(e, n.id)}
		onpointerleave={verlassen}
		onpointerdown={(e) => tippen(e, n.id)}
	>
		<!-- Dezente Glasfläche -->
		<rect
			x={n.x}
			y={r1(n.y)}
			width={n.w}
			height={r1(n.h)}
			rx="4"
			fill={`url(#glas-${n.id})`}
		/>

		<rect
			x={n.x}
			y={r1(n.y)}
			width={n.w}
			height={r1(n.h)}
			rx="4"
			fill="rgb(0 0 0 / 0.18)"
		/>

		<!-- Feine Kontur -->
		<rect
			x={n.x}
			y={r1(n.y)}
			width={n.w}
			height={r1(n.h)}
			rx="4"
			fill="none"
			stroke={n.outlineGlow}
			stroke-width="0.8"
			stroke-opacity="0.75"
		/>

		{#if n.h >= 22}
			<text
				x={xc}
				y={r1(yc - 5.5)}
				text-anchor="middle"
				dominant-baseline="central"
				fill={TEXT_HELL}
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
				fill={TEXT_WEISS}
				class="text-[9px] tabular-nums"
			>
				{n.id}
				{fmt(n.wert)}
			</text>
		{/if}
	</g>
{/snippet}

<!-- ============================================================
     HAUPTKOMPONENTE
     ============================================================ -->

<section class="relative flex max-h-full min-h-0 w-full flex-col gap-3 px-1 py-2">

	<!-- Kopfzeile -->
	<div class="flex shrink-0 items-center justify-between gap-3">
		<h2 class="shrink-0 text-xs font-light tracking-[0.22em] text-cream-300 uppercase">
			Energiefluss
			<span class="ml-2 tracking-normal text-cream-300/50 normal-case">
				kWh
			</span>
		</h2>

		<span class="min-w-0 truncate text-xs font-light text-cream-300/70 tabular-nums">
			{#if aktiv}
				{texte[aktiv]}
			{:else}
				Autarkie
				<span class="ml-1 font-semibold text-leaf-500">
					{AUTARKIEGRAD} %
				</span>
			{/if}
		</span>
	</div>

	<!-- Diagramm -->
	<div class="relative mx-auto aspect-[360/216] min-h-24 w-full max-w-[26rem] shrink">

		<svg
			viewBox="0 0 {B} {H}"
			class="h-full w-full select-none"
			role="img"
			aria-label="Energiefluss: PV und Netzbezug versorgen Speicher und Haus. Das Haus versorgt Haushalt, Heizung und Wasser."
		>
			<defs>

				<!-- Knotenverläufe -->
				{#each Object.values(knoten) as n (n.id)}
					<linearGradient
						id={`glas-${n.id}`}
						x1="0"
						y1="0"
						x2="1"
						y2="1"
					>
						<stop
							offset="0"
							stop-color={n.farbe}
							stop-opacity="0.92"
						/>
						<stop
							offset="1"
							stop-color={n.farbe}
							stop-opacity="0.65"
						/>
					</linearGradient>
				{/each}

				<!-- Farbverläufe der Energieflüsse -->
				{#each stroeme as s, i (s.id)}
					<linearGradient
						id={`ef-${i}`}
						gradientUnits="userSpaceOnUse"
						x1={s.x0}
						x2={s.x1}
						y1="0"
						y2="0"
					>
						<stop
							offset="0"
							stop-color={knoten[s.von].farbe}
						/>
						<stop
							offset="1"
							stop-color={knoten[s.nach].farbe}
						/>
					</linearGradient>
				{/each}

			</defs>

			<!-- Hintergrund zum Zurücksetzen -->
			<rect
				width={B}
				height={H}
				fill="transparent"
				onpointerdown={() => (aktiv = null)}
			/>

			<!-- ==================================================
			     ENERGIEFLÜSSE
			     ================================================== -->

			<g>
				{#each stroeme as s, i (s.id)}
					{@const istAktiv =
						!aktiv ||
						aktiv === s.id ||
						aktiv === s.von ||
						aktiv === s.nach}

					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<g
						class="cursor-pointer transition-opacity duration-200 motion-reduce:transition-none"
						opacity={istAktiv ? 1 : 0.3}
						onpointerenter={(e) => betreten(e, s.id)}
						onpointerleave={verlassen}
						onpointerdown={(e) => tippen(e, s.id)}
					>
						<path
							d={band(s)}
							fill={`url(#ef-${i})`}
							fill-opacity={deckkraft(s)}
							stroke={knoten[s.nach].farbe}
							stroke-width="0.5"
							stroke-opacity="0.3"
						>
							<title>{texte[s.id]}</title>
						</path>
					</g>
				{/each}
			</g>

			<!-- ==================================================
			     QUELLEN
			     ================================================== -->

			{@render imRechteck(pv)}
			{@render imRechteck(netz)}

			<!-- ==================================================
			     SENKEN
			     ================================================== -->

			{@render imRechteck(einsp)}
			{@render imRechteck(haushalt)}
			{@render imRechteck(heizung)}
			{@render imRechteck(wasser)}

			<!-- ==================================================
			     SPEICHER
			     ================================================== -->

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
					fill={`url(#glas-Speicher)`}
				/>

				<rect
					x={speicher.x}
					y={r1(speicher.y)}
					width={speicher.w}
					height={r1(speicher.h)}
					rx="4"
					fill="none"
					stroke={speicher.outlineGlow}
					stroke-width="0.8"
					stroke-opacity="0.8"
				/>

				<!-- Batterie-Symbol -->
				<g
					transform={`translate(${speicher.x + 6} ${r1(speicher.y + speicher.h / 2 - 4.5)})`}
				>
					<rect
						width="12"
						height="9"
						rx="1.5"
						fill="none"
						stroke={TEXT_HELL}
						stroke-width="1.2"
					/>

					<rect
						x="1.6"
						y="1.6"
						width="5.2"
						height="5.8"
						rx="0.6"
						fill={TEXT_WEISS}
					/>

					<rect
						x="13"
						y="2.8"
						width="1.8"
						height="3.4"
						rx="0.5"
						fill={TEXT_HELL}
					/>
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

			<!-- ==================================================
			     HAUS
			     ================================================== -->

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
					fill={`url(#glas-Haus)`}
				/>

				<rect
					x={haus.x}
					y={r1(haus.y)}
					width={haus.w}
					height={r1(haus.h)}
					rx="4"
					fill="none"
					stroke={haus.outlineGlow}
					stroke-width="0.8"
					stroke-opacity="0.8"
				/>

				{#if haus.h >= 24}
					{@const hxc = r1(haus.x + haus.w / 2)}
					{@const hyc = r1(haus.y + haus.h / 2)}

					<text
						x={hxc}
						y={r1(hyc - 6)}
						text-anchor="middle"
						dominant-baseline="central"
						fill={TEXT_HELL}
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

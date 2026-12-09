<!-- $lib/components/home/Verbrauch.svelte -->
<script lang="ts">
	import Sun from '@lucide/svelte/icons/sun';
	import Zap from '@lucide/svelte/icons/zap';

	let {
		strom
	}: {
		strom: {
			kwhHeute: number; // Netzbezug heute
			pvKwhHeute?: number | null; // optional: ohne Wert wird der Dummy genutzt
			kwhMonat: number;
		};
	} = $props();

	const PV_DUMMY_KWH = 1.2;

	// kwhHeute = Netzbezug, pvKwhHeute = selbst verbrauchter PV-Strom
	const netzKwh = $derived(Math.max(strom.kwhHeute, 0));
	const pvKwh = $derived(Math.max(strom.pvKwhHeute ?? PV_DUMMY_KWH, 0));
	const monatKwh = $derived(strom.kwhMonat);
	const istDummy = $derived(strom.pvKwhHeute == null);

	const gesamtKwh = $derived(pvKwh + netzKwh);
	const pvAnteil = $derived(gesamtKwh > 0 ? pvKwh / gesamtKwh : 0);

	const fmt = (v: number, stellen = 1) =>
		v.toLocaleString('de-DE', { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

	// ---------------------------------------------------------------------
	// Gauge-Ring
	// ---------------------------------------------------------------------
	const SWEEP = 270; // Grad, die Öffnung liegt unten
	const START = 225; // Grad im Kegelverlauf (0 = oben, im Uhrzeigersinn): 225 = unten links
	const FADE_MAX = 120; // Grad, maximale Länge des Verlaufs an den äußeren Enden

	// basis = Grundfarbe, hell = hellerer Ton, der im Verlauf kurz vor dem Ausblenden aufleuchtet
	const ORANGE = { basis: '226 103 47', hell: '244 166 88' };
	const TEAL = { basis: '42 157 184', hell: '92 196 220' };

	type Segment = { farbe: typeof ORANGE; von: number; bis: number };

	const farbe = (rgb: string, alpha: number) => `rgb(${rgb} / ${alpha})`;
	const deg = (v: number) => `${v.toFixed(2)}deg`;

	// Schwache Spur, die den Bogen auch dort andeutet, wo er ins Dunkle ausläuft
	const SPUR = `conic-gradient(from ${START}deg, rgb(255 255 255 / 0.04) 0deg ${SWEEP}deg, transparent ${SWEEP}deg)`;

	/**
	 * Kegelverlauf der Farben: PV (Orange) beginnt links unten, Netz (Teal) endet rechts unten.
	 * An den äußeren Enden laufen beide über einen helleren Ton ins Dunkle aus. Dort, wo
	 * PV und Netz zusammentreffen, stoßen die vollen Farben mit harter Kante und ohne Lücke
	 * aneinander.
	 */
	const ringFarben = $derived.by((): string | null => {
		const pvEnde = SWEEP * pvAnteil;
		const segmente: Segment[] = [];
		if (pvKwh > 0) segmente.push({ farbe: ORANGE, von: 0, bis: pvEnde });
		if (netzKwh > 0) segmente.push({ farbe: TEAL, von: pvEnde, bis: SWEEP });
		if (segmente.length === 0) return null;

		// Anteil des Segments, über den der Verlauf laufen darf (bei nur einem Segment an beiden Enden)
		const anteil = segmente.length === 1 ? 0.45 : 0.9;
		const stops: string[] = [];

		segmente.forEach((s, i) => {
			const c = s.farbe;
			const f = Math.min(FADE_MAX, (s.bis - s.von) * anteil);

			if (i === 0) {
				stops.push(
					`${farbe(c.basis, 0)} ${deg(s.von)}`,
					`${farbe(c.hell, 0.9)} ${deg(s.von + f * 0.6)}`,
					`${farbe(c.basis, 1)} ${deg(s.von + f)}`
				);
			} else {
				stops.push(`${farbe(c.basis, 1)} ${deg(s.von)}`);
			}

			if (i === segmente.length - 1) {
				stops.push(
					`${farbe(c.basis, 1)} ${deg(s.bis - f)}`,
					`${farbe(c.hell, 0.9)} ${deg(s.bis - f * 0.4)}`,
					`${farbe(c.basis, 0)} ${deg(s.bis)}`
				);
			} else {
				stops.push(`${farbe(c.basis, 1)} ${deg(s.bis)}`);
			}
		});

		return `conic-gradient(from ${START}deg, ${stops.join(', ')})`;
	});

	const ringHintergrund = $derived(ringFarben ? `${ringFarben}, ${SPUR}` : SPUR);
</script>

<!--
	Der Bereich füllt die ihm zugeteilte Höhe (flex-1). Die Gauge wird als Quadrat so groß wie möglich
	hineingesetzt: begrenzt von der Breite (84 %) oder der Höhe. Kopfzeile und Werte-Zeile liegen
	innerhalb dieses Quadrats (oben in den Ecken, unten in der Öffnung) und skalieren mit.
-->
<div class="gaugebox min-h-0 w-full flex-1">
	<div class="gauge relative">
		<!-- Kopfzeile: in den oberen Ecken, dort ist neben dem Kreis Platz -->
		<div class="gauge-kopf absolute flex items-start justify-between">
			<h2 class="kopf-titel font-light tracking-[0.22em] text-cream-300 uppercase">Verbrauch</h2>

			<div class="text-right leading-tight">
				<div class="kopf-wert font-semibold text-cream-100 tabular-nums">
					{fmt(monatKwh, 0)}<span class="ml-1 font-light text-cream-300">kWh</span>
				</div>
				<div class="kopf-label font-light text-cream-300/70">diesen Monat</div>
			</div>
		</div>

		<!-- Ring, Glow und Mitte -->
		<div
			class="absolute inset-0"
			role="img"
			aria-label="Heute gesamt {fmt(gesamtKwh)} Kilowattstunden, davon {fmt(
				pvKwh
			)} aus PV und {fmt(netzKwh)} aus dem Netz"
		>
			<!-- Glow: unscharfe Kopie des Ringes, nimmt die Farben des Verlaufs mit -->
			{#if ringFarben}
				<div class="gauge-glow absolute inset-[8%]" aria-hidden="true">
					<div class="gauge-ring h-full w-full rounded-full" style:background={ringFarben}></div>
				</div>
			{/if}

			<!-- Ring: Öffnung unten, PV und Netz berühren sich -->
			<div class="gauge-ring-huelle absolute inset-[8%]">
				<div class="gauge-ring h-full w-full rounded-full" style:background={ringHintergrund}></div>
			</div>

			<!-- Mitte: dunkles Metall mit Lichtstich oben links, Zahl dezent eingelassen -->
			<div
				class="gauge-scheibe absolute inset-[23%] flex items-center justify-center rounded-full"
			>
				<div class="flex items-baseline gap-[0.2em]">
					<span class="gauge-wert font-semibold text-cream-100 tabular-nums">{fmt(gesamtKwh)}</span>
					<span class="gauge-einheit font-light text-cream-300">kWh</span>
				</div>
			</div>
		</div>

		<!-- Erzeugt und bezogen nebeneinander: sitzt in der Öffnung der Gauge -->
		<div class="gauge-zeile absolute grid grid-cols-2 divide-x divide-ink-800">
			<div class="px-[3cqw] text-center">
				<div
					class="zeile-wert flex items-center justify-center gap-[1.6cqw] font-semibold text-orange-500 tabular-nums"
				>
					<Sun class="h-[clamp(14px,8cqw,22px)] w-[clamp(14px,8cqw,22px)] shrink-0 stroke-[1.75]" />
					<span
						>{fmt(pvKwh)}<span class="zeile-einheit ml-1 font-light text-cream-300"
							>kWh{istDummy ? '*' : ''}</span
						></span
					>
				</div>
				<div class="zeile-label mt-0.5 font-light tracking-wide text-cream-300/70">
					PV-Erzeugung
				</div>
			</div>
			<div class="px-[3cqw] text-center">
				<div
					class="zeile-wert flex items-center justify-center gap-[1.6cqw] font-semibold text-teal-500 tabular-nums"
				>
					<Zap class="h-[clamp(14px,8cqw,22px)] w-[clamp(14px,8cqw,22px)] shrink-0 stroke-[1.75]" />
					<span
						>{fmt(netzKwh)}<span class="zeile-einheit ml-1 font-light text-cream-300">kWh</span></span
					>
				</div>
				<div class="zeile-label mt-0.5 font-light tracking-wide text-cream-300/70">Netzbezug</div>
			</div>
		</div>
	</div>
</div>

<style>
	/* Platzhalter für die Gauge: bekommt seine Höhe vom Eltern-Flex und stellt sie als
	   Container (cqw/cqh) für die Größe der Gauge bereit */
	.gaugebox {
		container-type: size;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	/* Gauge: Quadrat, begrenzt von Breite (84 %) und Höhe, mindestens 9 rem.
	   Als eigener Container skaliert alles darin (Schrift, Abstände) mit ihrer Breite. */
	.gauge {
		container-type: inline-size;
		flex: none;
		aspect-ratio: 1;
		width: min(84cqw, max(100cqh, 9rem));
	}

	/* Kopfzeile und Werte-Zeile ragen seitlich über das Quadrat hinaus, bis zur Breite des Bereichs */
	.gauge-kopf {
		top: 0;
		left: -9.5cqw;
		right: -9.5cqw;
		padding-inline: 0.4cqw;
	}

	.gauge-zeile {
		bottom: 1cqw;
		left: -9.5cqw;
		right: -9.5cqw;
	}

	.kopf-titel {
		font-size: clamp(10px, 4.6cqw, 12px);
	}

	.kopf-wert {
		font-size: clamp(12px, 5.6cqw, 15px);
	}

	.kopf-label {
		font-size: clamp(10px, 4.6cqw, 12px);
	}

	.zeile-wert {
		font-size: clamp(16px, 9.4cqw, 26px);
		line-height: 1.3;
	}

	.zeile-einheit {
		font-size: clamp(11px, 5.4cqw, 15px);
	}

	.zeile-label {
		font-size: clamp(10px, 4.8cqw, 13px);
	}

	.gauge-wert {
		font-size: 11.5cqw;
		line-height: 1;
		text-shadow:
			0 0 14px rgb(255 255 255 / 0.16),
			0 1px 1px rgb(0 0 0 / 0.55);
	}

	.gauge-einheit {
		font-size: 4.4cqw;
	}

	/* Glow: der Ring selbst ist maskiert, der Weichzeichner sitzt deshalb auf der Hülle */
	.gauge-glow {
		filter: blur(3.2cqw);
		opacity: 0.75;
	}

	/* Ring: Ausschnitt aus einem Kreis, innen 69 % und außen 100 % der Ring-Breite.
	   Die Hülle trägt den Schatten, weil die Maske am Ring selbst ihn sonst abschneiden würde. */
	.gauge-ring-huelle {
		filter: drop-shadow(0 3px 5px rgb(var(--shadow-rgb) / 0.5));
	}

	.gauge-ring {
		-webkit-mask: radial-gradient(
			circle farthest-side,
			transparent 68.6%,
			#000 69%,
			#000 99.4%,
			transparent 100%
		);
		mask: radial-gradient(
			circle farthest-side,
			transparent 68.6%,
			#000 69%,
			#000 99.4%,
			transparent 100%
		);
	}

	/* Mitte der Gauge: dunkles, fein gebürstetes Metall, Lichtstich von oben links,
	   innen zur unteren rechten Kante hin abgedunkelt, dazu ein weicher Schlagschatten */
	.gauge-scheibe {
		background:
			radial-gradient(
				110% 110% at 28% 16%,
				rgb(255 255 255 / 0.13) 0%,
				rgb(255 255 255 / 0.04) 38%,
				transparent 65%
			),
			repeating-conic-gradient(from 0deg, rgb(255 255 255 / 0.02) 0deg 2deg, transparent 2deg 4deg),
			conic-gradient(
				from 20deg,
				#2a2b31,
				#3a3c44,
				#202126,
				#33353c,
				#2a2b31,
				#393b43,
				#202126,
				#33353c,
				#2a2b31
			);
		box-shadow:
			inset -6px -10px 18px rgb(0 0 0 / 0.35),
			inset 3px 4px 10px rgb(255 255 255 / 0.04),
			0 4px 8px rgb(var(--shadow-rgb) / 0.6),
			0 16px 30px rgb(var(--shadow-rgb) / 0.55);
	}

	/* Rand: nur oben links als feine helle Kante, läuft nach unten rechts aus */
	.gauge-scheibe::before {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: 9999px;
		padding: 1px;
		background: linear-gradient(
			145deg,
			rgb(255 255 255 / 0.4) 0%,
			rgb(255 255 255 / 0.1) 30%,
			transparent 55%
		);
		-webkit-mask:
			linear-gradient(#000 0 0) content-box,
			linear-gradient(#000 0 0);
		-webkit-mask-composite: xor;
		mask-composite: exclude;
		pointer-events: none;
	}
</style>
<!-- $lib/components/home/Verbrauch.svelte -->
<script lang="ts">
	import Sun from '@lucide/svelte/icons/sun';
	import Zap from '@lucide/svelte/icons/zap';

	let {
		strom
	}: {
		strom: {
			kwhHeute: number | null; // Netzbezug heute
			pvKwhHeute?: number | null; // optional: ohne Wert wird der Dummy genutzt
			kwhMonat: number | null;
		};
	} = $props();

	const PV_DUMMY_KWH = 1.2;

	// kwhHeute = Netzbezug, pvKwhHeute = selbst verbrauchter PV-Strom
	const netzKwh = $derived(strom.kwhHeute === null ? null : Math.max(strom.kwhHeute, 0));
	const pvKwh = $derived(Math.max(strom.pvKwhHeute ?? PV_DUMMY_KWH, 0));
	const monatKwh = $derived(strom.kwhMonat);
	const istDummy = $derived(strom.pvKwhHeute == null);

	const gesamtKwh = $derived(netzKwh === null ? null : pvKwh + netzKwh);
	const pvAnteil = $derived(gesamtKwh ? pvKwh / gesamtKwh : 0);

	const fmt = (v: number | null, stellen = 1) =>
		v === null
			? '–'
			: v.toLocaleString('de-DE', { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

	// ---------------------------------------------------------------------
	// Teilkreis-Gauge (SVG): 270° Bogen mit Öffnung unten (135° -> 405°)
	// ---------------------------------------------------------------------
	const SIZE = 220;
	const CX = SIZE / 2;
	const CY = SIZE / 2;
	const R = 78;
	const STROKE_W = 13;
	const CIRCUMFERENCE = 2 * Math.PI * R;
	const SWEEP_DEG = 270;
	const START_DEG = 135; // 0° = rechts (3 Uhr), 135° = unten links, im Uhrzeigersinn bis 405° = unten rechts
	const ARC_LEN = (CIRCUMFERENCE * SWEEP_DEG) / 360;

	const pvLen = $derived(ARC_LEN * pvAnteil);
	const netzLen = $derived(Math.max(0, ARC_LEN - pvLen));

	function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
		const rad = (angleDeg * Math.PI) / 180;
		return {
			x: cx + r * Math.cos(rad),
			y: cy + r * Math.sin(rad)
		};
	}

	function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
		const start = polarToCartesian(cx, cy, r, startAngle);
		const end = polarToCartesian(cx, cy, r, endAngle);
		const sweep = endAngle - startAngle;
		const largeArcFlag = sweep > 180 ? '1' : '0';
		return `M ${start.x.toFixed(3)} ${start.y.toFixed(3)} A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x.toFixed(3)} ${end.y.toFixed(3)}`;
	}

	const trackPath = describeArc(CX, CY, R, START_DEG, START_DEG + SWEEP_DEG);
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

		<!-- Hintergrund-Lichthöfe, Ring-Architektur und innere Scheibe -->
		<div
			class="absolute inset-0"
			role="img"
			aria-label="Heute gesamt {fmt(gesamtKwh)} Kilowattstunden, davon {fmt(
				pvKwh
			)} aus PV und {fmt(netzKwh)} aus dem Netz"
		>
			<!-- Weicher Hintergrund-Schimmer wie in der Vorlage (Orange links, Teal rechts) -->
			<div class="gauge-ambient pointer-events-none absolute inset-[-18%]" aria-hidden="true"></div>

			<!-- Mehrschichtiger Ring mit Glanzpunkt, Spur und aktiven PV/Netz-Segmenten -->
			<svg
				viewBox="0 0 {SIZE} {SIZE}"
				class="gauge-svg relative z-10 h-full w-full overflow-visible"
				aria-hidden="true"
			>
				<defs>
					<filter id="vorlage-glow" x="-40%" y="-40%" width="180%" height="180%">
						<feGaussianBlur stdDeviation="5.5" result="blur" />
						<feMerge>
							<feMergeNode in="blur" />
							<feMergeNode in="SourceGraphic" />
						</feMerge>
					</filter>

					<filter id="vorlage-spec-glow" x="-60%" y="-60%" width="220%" height="220%">
						<feGaussianBlur stdDeviation="3.2" result="blur" />
						<feMerge>
							<feMergeNode in="blur" />
							<feMergeNode in="SourceGraphic" />
						</feMerge>
					</filter>

					<!-- PV: Orange-Verlauf mit hellem Kern -->
					<linearGradient id="pv-vorlage-grad" x1="15%" y1="90%" x2="85%" y2="15%">
						<stop offset="0%" stop-color="rgb(226 103 47 / 0.25)" />
						<stop offset="35%" stop-color="rgb(226 103 47 / 0.95)" />
						<stop offset="80%" stop-color="rgb(248 168 92 / 1)" />
						<stop offset="100%" stop-color="rgb(255 224 178 / 1)" />
					</linearGradient>

					<!-- Netz: Teal-Verlauf mit hellem Akzent -->
					<linearGradient id="netz-vorlage-grad" x1="80%" y1="15%" x2="85%" y2="95%">
						<stop offset="0%" stop-color="rgb(110 225 245 / 0.95)" />
						<stop offset="45%" stop-color="rgb(42 157 184 / 0.95)" />
						<stop offset="100%" stop-color="rgb(20 92 112 / 0.35)" />
					</linearGradient>

					<!-- Metallischer Rahmenverlauf rund um den Ring -->
					<linearGradient id="bezel-grad" x1="15%" y1="10%" x2="85%" y2="90%">
						<stop offset="0%" stop-color="rgb(255 255 255 / 0.42)" />
						<stop offset="35%" stop-color="rgb(255 255 255 / 0.08)" />
						<stop offset="70%" stop-color="rgb(8 11 18 / 0.65)" />
						<stop offset="100%" stop-color="rgb(255 255 255 / 0.16)" />
					</linearGradient>
				</defs>

				<!-- Äußerer dunkler Stufenring mit feiner Lichtkante -->
				<circle
					cx={CX}
					cy={CY}
					r={R + STROKE_W * 1.15}
					fill="rgb(13 18 28 / 0.72)"
					stroke="url(#bezel-grad)"
					stroke-width="1.2"
				/>

				<!-- Feiner äußerer Zierkreis wie in der Vorlage -->
				<circle
					cx={CX}
					cy={CY}
					r={R + STROKE_W * 0.72}
					fill="none"
					stroke="rgb(255 255 255 / 0.07)"
					stroke-width="0.9"
				/>

				<!-- Eingelassene 270°-Teilkreis-Spur -->
				<path
					d={trackPath}
					fill="none"
					stroke="rgb(7 10 16 / 0.85)"
					stroke-width={STROKE_W + 4}
					stroke-linecap="round"
				/>
				<path
					d={trackPath}
					fill="none"
					stroke="rgb(255 255 255 / 0.06)"
					stroke-width={STROKE_W}
					stroke-linecap="round"
				/>

				<!-- Aktiver PV-Bogen (Orange) -->
				{#if pvKwh > 0 && pvLen > 0}
					<path
						d={trackPath}
						fill="none"
						stroke="url(#pv-vorlage-grad)"
						stroke-width={STROKE_W - 1}
						stroke-linecap="round"
						stroke-dasharray="{pvLen.toFixed(2)} {CIRCUMFERENCE.toFixed(2)}"
						filter="url(#vorlage-glow)"
					/>
				{/if}

				<!-- Aktiver Netzbezug-Bogen (Teal) -->
				{#if netzKwh !== null && netzKwh > 0 && netzLen > 0}
					<path
						d={trackPath}
						fill="none"
						stroke="url(#netz-vorlage-grad)"
						stroke-width={STROKE_W - 1}
						stroke-linecap="round"
						stroke-dasharray="{netzLen.toFixed(2)} {CIRCUMFERENCE.toFixed(2)}"
						stroke-dashoffset={(-pvLen).toFixed(2)}
						filter="url(#vorlage-glow)"
					/>
				{/if}

				<!-- Heller Lichtreflex oben links am äußeren Ring (inspiriert von der Vorlage) -->
				<!-- <path
					d={describeArc(CX, CY, R + STROKE_W * 0.72, 195, 232)}
					fill="none"
					stroke="rgb(215 242 255 / 0.85)"
					stroke-width="2"
					stroke-linecap="round"
					filter="url(#vorlage-spec-glow)"
				/> -->
			</svg>

			<!-- Innere tiefe Scheibe mit weichem Rand und zentralem Gesamtwert -->
			<div
				class="gauge-scheibe absolute inset-[24.5%] z-20 flex items-center justify-center rounded-full"
			>
				<div class="flex items-baseline gap-[0.2em]">
					<span class="gauge-wert font-bold text-cream-100 tabular-nums">{fmt(gesamtKwh)}</span>
					<span class="gauge-einheit font-light text-cream-300">kWh</span>
				</div>
			</div>
		</div>

		<!-- Erzeugt und bezogen nebeneinander: sitzt in der Öffnung der Gauge -->
		<div class="gauge-zeile relative z-20 grid grid-cols-2 divide-x divide-ink-800">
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
	.gaugebox {
		container-type: size;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.gauge {
		container-type: inline-size;
		flex: none;
		aspect-ratio: 1;
		width: min(84cqw, max(100cqh, 9rem));
	}

	.gauge-kopf {
		top: 0;
		left: -9.5cqw;
		right: -9.5cqw;
		padding-inline: 0.4cqw;
	}

	.gauge-zeile {
		position: absolute;
		bottom: -14cqw;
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
		font-size: 13cqw;
		line-height: 1;
		text-shadow:
			0 2px 12px rgb(0 0 0 / 0.7),
			0 0 18px rgb(255 255 255 / 0.12);
	}

	.gauge-einheit {
		font-size: 6cqw;
	}

	/* Hintergrund-Lichthöfe wie in der Vorlage: links warmes Orange, rechts kühles Teal */
	.gauge-ambient {
		background:
			radial-gradient(45% 45% at 14% 58%, rgb(226 103 47 / 0.22), transparent 72%),
			radial-gradient(45% 45% at 88% 52%, rgb(42 157 184 / 0.22), transparent 72%),
			radial-gradient(60% 60% at 50% 45%, rgb(16 24 40 / 0.55), transparent 75%);
		filter: blur(18px);
	}

	/* Tiefe dunkle Scheibe mit weichem Schatten und feiner Kanten-Tiefe */
	.gauge-scheibe {
		background:
			radial-gradient(
				115% 105% at 35% 15%,
				rgb(255 255 255 / 0.06) 0%,
				rgb(255 255 255 / 0.015) 42%,
				transparent 70%
			),
			radial-gradient(circle at 50% 55%, #121722 0%, #0b0e15 85%);
		border: 1px solid rgb(255 255 255 / 0.09);
		box-shadow:
			inset 0 2px 6px rgb(0 0 0 / 0.75),
			inset 0 1px 0 rgb(255 255 255 / 0.12),
			0 12px 28px rgb(0 0 0 / 0.65);
	}
</style>
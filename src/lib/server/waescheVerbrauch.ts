// src/lib/server/waescheVerbrauch.ts
import { queryApi } from './influxClient';

export type WaescheVerbrauch = { monat: number | null; vormonat: number | null }; // kWh

const BUCKET = 'geraete_1d';
const CACHE_MS = 5 * 60 * 1000; // Tageswerte ändern sich langsam

type Zeile = { geraet: string; _value: number };

// Verbrauch = Zuwachs des Zählerstands (Wh) im Zeitraum, in kWh.
// range beginnt einen Tag früher, damit der Endstand des Vortags als Ausgangswert dient.
const abfrage = (start: string, stop: string) => `
import "date"
import "timezone"

option location = timezone.location(name: "Europe/Berlin")

monatStart = date.truncate(t: now(), unit: 1mo)

from(bucket: "${BUCKET}")
	|> range(start: date.sub(d: 1d, from: ${start}), stop: ${stop})
	|> filter(fn: (r) => r._measurement == "waesche" and r._field == "energie_wh")
	|> group(columns: ["geraet"])
	|> sort(columns: ["_time"])
	|> increase()
	|> last()
	|> map(fn: (r) => ({r with _value: r._value / 1000.0}))
	|> keep(columns: ["geraet", "_value"])
`;

const Q_MONAT = abfrage('monatStart', 'now()');
const Q_VORMONAT = abfrage('date.sub(d: 1mo, from: monatStart)', 'monatStart');

let cache: { ts: number; daten: Record<string, WaescheVerbrauch> } | null = null;

export async function getWaescheVerbrauch(): Promise<Record<string, WaescheVerbrauch>> {
	if (cache && Date.now() - cache.ts < CACHE_MS) return cache.daten;

	try {
		const [monat, vormonat] = await Promise.all([
			queryApi.collectRows<Zeile>(Q_MONAT),
			queryApi.collectRows<Zeile>(Q_VORMONAT)
		]);

		const daten: Record<string, WaescheVerbrauch> = {};
		const eintrag = (id: string) => (daten[id] ??= { monat: null, vormonat: null });
		for (const r of monat) eintrag(r.geraet).monat = r._value;
		for (const r of vormonat) eintrag(r.geraet).vormonat = r._value;

		cache = { ts: Date.now(), daten };
		return daten;
	} catch (err) {
		console.error('⚠️ Wäsche-Verbrauch konnte nicht gelesen werden:', err);
		return cache?.daten ?? {}; // zuletzt bekannte Werte, sonst leer (Karte zeigt "–")
	}
}
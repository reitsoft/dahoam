// routes/start/+page.server.ts
import { env } from '$env/dynamic/private';
import { getNetzbezugHeuteUndMonat } from '$lib/server/smaHomeManager';
import { getLuefterStatus } from '$lib/server/luefter';
import { getHausKarte } from '$lib/server/ebus';
import { isKlingelAktiv, doorbellState } from '$lib/server/mqtt';
const formatEuro = (n: number) => {
	if (isNaN(n) || n === null || n === undefined) return '0,00';
	return n.toFixed(2).replace('.', ',');
};
export const load = async () => {
	// Fallback auf 0.30 €/kWh, falls die Umgebungsvariable nicht gesetzt ist
	const rawPreis = env.PREIS_PRO_KWH ? parseFloat(env.PREIS_PRO_KWH.replace(',', '.')) : 0.3;
	const preisProKwh = isNaN(rawPreis) ? 0.3 : rawPreis;
		const werte = await getNetzbezugHeuteUndMonat().catch((err) => {
		console.error('InfluxDB nicht erreichbar:', err);
		return null;
	});
	const heute = werte?.heute ?? null;
	const monat = werte?.monat ?? null;
	return {
		strom: {
			kwhHeute: heute === null ? null : Math.round(heute),
			kostenHeute: heute === null ? '–' : formatEuro(heute * preisProKwh),
			kwhMonat: monat === null ? null : Math.round(monat),
			kostenMonat: monat === null ? '–' : formatEuro(monat * preisProKwh)
		},
		haus: getHausKarte(),
		luefter: {
			status: getLuefterStatus()
		},
		haustuer: {
			klingelAktiv: isKlingelAktiv(),
			mutedUntil: doorbellState.mutedUntil
		}
	};
};

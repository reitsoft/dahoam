// src/routes/geraete/+page.server.ts
import { geschirrspuelerState } from '$lib/server/homeconnect';
import { waescheStates } from '$lib/server/waesche';
import { getWaescheVerbrauch } from '$lib/server/waescheVerbrauch';

export const load = async () => ({
	geschirrspueler: { ...geschirrspuelerState },
	waesche: Object.fromEntries(waescheStates),
	verbrauch: await getWaescheVerbrauch() // { [geraeteId]: { monat, vormonat } } in kWh
});
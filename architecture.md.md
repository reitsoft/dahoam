# Systemarchitektur – Dahoam (Smart Home Dashboard)

Dieses Dokument beschreibt die Softwarearchitektur, die Verzeichnisstruktur, den Datenfluss sowie die Sicherheits- und Integrationskonzepte der **Dahoam**-Anwendung.

---

## 1. Überblick & Technologie-Stack

**Dahoam** ist ein lokales Smart-Home- und Familien-Dashboard, das als Progressive Web App (PWA) konzipiert ist.

* **Framework:** SvelteKit (mit Svelte 5 Runes: `$state`, `$derived`, `$effect`, `$props`)
* **Runtime / Adapter:** Node.js (`@sveltejs/adapter-node`), verwaltet über PM2
* **Styling:** Tailwind CSS v4 (inkl. `@tailwindcss/forms` & `@tailwindcss/typography`)
* **Visualisierung:** Chart.js (`svelte-chartjs`, `chartjs-chart-sankey`, `chartjs-plugin-annotation`)
* **IoT & Messaging:** MQTT (`mqtt.js`) für Echtzeit-Hardwaresteuerung (Shelly-Geräte, eBUS-Heizung)
* **Zeitreihendatenbank:** InfluxDB v2 (`@influxdata/influxdb-client`) für Stromzähler- und PV-Daten (SMA Sunny Home Manager)
* **Authentifizierung:** WebAuthn / Passkeys (`@simplewebauthn/server` & `@simplewebauthn/browser`) für sicherheitskritische Aktionen (Haustüröffner)
* **Deployment:** GitHub Actions über Tailscale-VPN und SSH

---

## 2. Verzeichnisstruktur

```text
├── .github/workflows/       # CI/CD-Pipeline (Deployment via Tailscale & SSH)
├── data/                    # Lokale Laufzeit-Persistenz (JSON-Dateien für Lüfter, Klingel, Passkeys)
├── src/
│   ├── hooks.server.ts      # Server-Start-Hooks (Initialisierung von Lüfter-Logik & MQTT-Statistiken)
│   ├── lib/
│   │   ├── components/      # Modulare UI-Komponenten (nach Domänen gruppiert: energy, home, school, shutters, weather)
│   │   ├── config/          # Statische Konfigurationen (Geräte-IDs, Stundenplan, Ferientermine)
│   │   ├── server/          # Serverseitige Geschäftslogik & Hardware-Anbindungen (MQTT, InfluxDB, WebAuthn, eBUS)
│   │   ├── stores/          # Clientseitige reaktive Svelte-5-Stores (inkl. SSE-Clients)
│   │   └── utilities/       # Hilfsfunktionen (z. B. Taupunkt- & Kondensationsberechnung)
│   └── routes/
│       ├── api/             # REST- und SSE-Endpunkte (Backend-API)
│       ├── energy/          # Energie- & PV-Übersicht
│       ├── school/          # Stundenplan & Schultermine
│       ├── setup/           # Passkey-Registrierung (geschützt durch Setup-Secret)
│       ├── shutters/        # Rolladensteuerung
│       └── weather/         # Wetter & Vorhersage (Open-Meteo)
└── static/                  # Statische Assets, Fonts (Caveat) & PWA-Icons
```

---

## 3. Kernkomponenten & Domänen

### 3.1 IoT & Echtzeit-Kommunikation (MQTT & SSE)
* **MQTT-Client (`src/lib/server/mqtt.ts`):** Hält eine persistente Singleton-Verbindung (`globalThis.__mqttClient`) zum lokalen MQTT-Broker.
  * **Rolläden (`SHUTTER_LIST`):** Abonniert Status-Updates (`+/status/cover:0`) und RPC-Antworten (`<CLIENT_ID>/rpc`). Befehle werden als JSON-RPC (`Cover.Open`, `Cover.Close`, `Cover.Stop`, `Cover.GoToPosition`) gesendet.
  * **Sensoren (`SENSOR_LIST`):** Empfängt Daten von Shelly H&T Gen3 Sensoren (Bad, Keller) und cacht diese lokal in `.sensor-cache.json`.
  * **Klingel & Türöffner (`Klingel-Tuer`):** Steuert über einen Shelly Pro 3 den Klingelgong (inkl. 8-Stunden-Stummschaltung) und den elektrischen Türöffner (3 Sekunden Impuls via `toggle_after`).
  * **Heizung (`ebusd`):** Liest Telemetriedaten der Wärmepumpe/Heizungsanlage (`ebusd/hmu/+`, `ebusd/ctlv3/+`, `ebusd/vr_71/+`) aus und pollt selten gesendete Werte aktiv alle 5 Minuten (`src/lib/server/ebus.ts`).
* **Server-Sent Events (SSE):**
  * `/api/shutter/stream` und `/api/sensor/stream` pushen Zustandsänderungen aus dem Server-Speicher verzögerungsfrei an verbundene Clients.
  * Client-Stores (`shutters.sse.svelte.ts`, `sensors.sse.svelte.ts`) verwalten die Verbindung inkl. Throttling (500 ms bei Rolläden) und automatischem Reconnect.

### 3.2 Automatisierung (Bad-Lüfter)
* **`src/lib/server/luefter.ts`:** Läuft dauerhaft im Server-Prozess (initialisiert über `hooks.server.ts`).
* **Betriebsmodi:** `AUTO`, `TIMER` (10 Min.), `AUS`.
* **Automatik-Logik:** Schaltet den Lüfter (`bad-luefter`) ein, sobald die Luftfeuchtigkeit im Bad $\ge 70\,\%$ erreicht (max. 30 Min. Laufzeit, danach 60 Min. Sperrzeit/Cooldown). Schaltet vorzeitig ab, wenn die Feuchte unter $65\,\%$ (Hysterese $5\,\%$) fällt.
* **Persistenz:** Speichert Modus, Timer-Endzeit und letzte Abschaltzeit in `data/luefter.json`, um Server-Neustarts zu überstehen.

### 3.3 Energiemanagement (InfluxDB)
* **`src/lib/server/influxClient.ts`:** Zentraler InfluxDB-Query-Client.
* **`src/lib/server/stromzaehler.ts` & `smaHomeManager.ts`:**
  * Aggregiert Verbrauchs-, Bezugs- und Einspeisedaten über verschiedene Retention-Buckets (`sma_raw`, `sma_15m`, `sma_1h`, `sma_1d`, `sma_1mo`, `sma_1y` sowie `stromzaehler_1d`).
  * Kombiniert historische Bucket-Daten mit Live-Differenzberechnungen für den laufenden Tag (`getVerbrauchHeute`, `getHeuteLive`).
  * Unterstützt einen Mock-Modus (`USE_MOCK_DATA=true` in `stromzaehler.index.ts`) für lokale Entwicklung ohne Datenbankzugriff.

### 3.4 Bauphysik / Kellerlüftung
* **`src/lib/utilities/taupunkt.ts`:** Berechnet nach der Magnus-Formel den Taupunkt und die absolute Luftfeuchte aus Innen- (Keller-Sensor) und Außendaten (Open-Meteo API).
* Bewertet das Lüftungsverhalten in drei Zuständen: `ok`, `kondensation` (Wandabstand $< 2\,\text{K}$) und `befeuchtend` (Taupunkt-Gewinn $< 1\,\text{K}$).

### 3.5 Familie & Schule
* **Stundenplan & Ferien (`src/lib/config/stundenplan.ts`, `ferien.ts`):** Statische Konfigurationen für den Schulalltag.
* **Termine (`src/lib/server/termine.ts` & `/api/termine`):** CRUD-API für Schultermine mit lokaler JSON-Persistenz in `.termine.json`.

---

## 4. Datenfluss-Übersicht

```text
[Hardware / Shelly / eBUS] ◄──(MQTT)──► [SvelteKit Node Server] ◄──(Flux)──► [InfluxDB]
                                              │          ▲
                                        (SSE / REST)   (REST)
                                              ▼          │
                                    [Browser / PWA (Svelte 5)]
                                              │
                                          (HTTPS)
                                              ▼
                                      [Open-Meteo API]
```

---

## 5. Sicherheitskonzept

1. **WebAuthn / Passkeys (`src/lib/server/webauthn.ts`):**
   * Das Öffnen der Haustür (`/api/door/open`) erfordert zwingend eine biometrische/kryptografische Nutzerverifikation (`userVerification: 'required'`).
   * Challenges sind Einmal-Tokens mit einer Gültigkeit von 60 Sekunden.
   * Die Registrierung neuer Geräte (`/setup`, `/api/webauthn/register/*`) ist durch einen `x-setup-secret`-Header abgesichert, der mittels `timingSafeEqual` geprüft wird.
2. **Netzwerk & Deployment:**
   * Die Anwendung ist für den Betrieb im lokalen Heimnetzwerk bzw. über ein **Tailscale-VPN** ausgelegt.
   * Deployments erfolgen automatisiert über GitHub Actions via Tailscale-Tunnel und SSH auf `/opt/apps/dahoam` (inkl. Backup von `.termine.json`).
3. **Datenhaltung:**
   * Sensible Zugangsdaten (MQTT, InfluxDB, WebAuthn-Secrets) werden ausschließlich über private Umgebungsvariablen (`$env/dynamic/private`) geladen.
   * Registrierte Passkey-Public-Keys werden lokal mit eingeschränkten Dateirechten (`0o600`) in `data/passkeys.json` abgelegt.
```

Die Datei `ARCHITECTURE.md` wurde mit allen relevanten Systemkomponenten, Datenflüssen und Sicherheitsmechanismen aus deinem Codebase-Dump erstellt. Möchtest du bestimmte Bereiche (z. B. die API-Endpunkte oder das Datenbankschema) noch detaillierter dokumentieren?
# API-Grenzen, Rate-Limiting & Sicherheit (Express & Cloudflare Pages)

Dieses Dokument beschreibt den Ist-Zustand der Schutzmechanismen für alle Endpunkte unter `/api/*` auf dem Node/Express-Server (`server.ts`) sowie den Cloudflare Pages Functions (`functions/api/[[path]].ts` → `src/lib/api/pagesApi.ts`).

## 1. Übersicht der Rate-Limits

Beide Laufzeiten verwenden ein **60-Sekunden-Fenster** je Client-Schlüssel:

| Bereich / Endpunkt | Express (`server.ts`) | Cloudflare Pages **mit** Bindings | Cloudflare Pages **ohne** Bindings (Fallback pro Isolate) |
| --- | --- | --- | --- |
| Allgemein (`/api/*`, ohne `/api/health`) | `65` / Min. | `65` / Min. (`RATE_LIMIT_API`) | `30` / Min. |
| Feed-Abruf mit `force: true` (`POST /api/feeds/fetch`) | `6` / Min. | `6` / Min. (`RATE_LIMIT_FEED_FORCE`) | `3` / Min. |
| KI-Proxy (`POST /api/ai/proxy`) | `10` / Min. | `10` / Min. (`RATE_LIMIT_AI`) | `5` / Min. |
| TTS-Proxy (`POST /api/tts/proxy`) | `20` / Min. | `20` / Min. (`RATE_LIMIT_TTS`) | `10` / Min. |

- **`force: true`-Begrenzung:** Ein erzwungener Feed-Abruf umgeht den serverseitigen Feed-Cache (`90 s` in Express, `180 s` in Pages). Deshalb gilt dafür ein eigenes, deutlich engeres Limit (`RATE_LIMIT_FEED_FORCE`), während normale Cache-freundliche Abrufe (`force: false`) nicht auf dieses Kontingent angerechnet werden.
- **Unbekannte API-Pfade (`404` JSON):** Sowohl Express (inkl. Produktions-SPA-Fallback) als auch Cloudflare Pages Functions beantworten unbekannte `/api/*`-Routen für **alle** HTTP-Methoden (`GET`, `POST`, `PUT`, `DELETE`, …) mit HTTP `404` und `{"error":"Not found"}` (`Content-Type: application/json`, `Cache-Control: no-store`) statt `index.html` mit Status `200`.

## 2. Herkunftsprüfung (`Origin` & `Sec-Fetch-Site`) und ihre Grenzen

`checkApiOrigin` (`src/lib/api/originGuard.ts`) prüft alle `/api/*`-Endpunkte (außer `/api/health`, das nur explizit fremde Origins blockt) auf einen passenden `Origin`-Header oder `Sec-Fetch-Site: same-origin` und weist fremde/fehlende Werte mit HTTP `403` ab.

**Wichtige Einordnung:**
- Im **Browser** verhindert dies Cross-Site-Anfragen durch fremde Websites (CSRF/Drive-by-Nutzung), weil Browser weder `Origin` noch `Sec-Fetch-*` fälschen lassen.
- Gegen **Skripte oder CLI-Clients** (z. B. `curl`) schützt diese Header-Prüfung **nicht**, da Nicht-Browser-Clients beliebige `Origin`- und `Sec-Fetch-Site`-Header selbst setzen können. Für echte Last- und Missbrauchsgrenzen sorgen deshalb die serverseitigen Rate-Limits sowie im Cloudflare-Betrieb die Workers-Bindings und optionale WAF-Regeln.

## 3. Express vs. Cloudflare Pages (Bindings, IP-Erkennung & Fallback)

### Express (`server.ts`)
- Nutzt `express-rate-limit` im Prozessspeicher (pro Instanz).
- Hinter einem Reverse-Proxy muss `OPENNEWS_TRUST_PROXY` gesetzt werden (einzelne Proxy-IPs oder CIDRs), damit `req.ip` die echte Client-Adresse statt der Proxy-IP sieht.

### Cloudflare Pages (`src/lib/api/pagesApi.ts`)
- **Client-Schlüssel:** Standardmäßig wird ausschließlich `CF-Connecting-IP` verwendet. `X-Forwarded-For` wird **ignoriert**, sofern nicht explizit `OPENNEWS_TRUST_XFF=1` (nur für lokale Tests oder vertraute Proxys) gesetzt ist.
- **Optionale Rate-Limit-Bindings:**
  - `RATE_LIMIT_API`
  - `RATE_LIMIT_AI`
  - `RATE_LIMIT_TTS`
  - `RATE_LIMIT_FEED_FORCE`
- **Verhalten ohne Bindings:** Fehlen eines oder mehrere `RATE_LIMIT_*`-Bindings, greift pro Cloudflare-Workers-Isolate automatisch der strengere Sliding-Window-In-Memory-Fallback (`30` / `3` / `5` / `10` pro Minute). Beim ersten betroffenen Aufruf protokolliert der Isolate einmalig eine deutliche `console.warn`-Meldung (ohne Geheimnisse), und `GET /api/health` weist den aktiven Zustand nicht-sensitiv unter `rateLimit` aus (`mode`: `bindings` | `partial-fallback` | `memory-fallback`, `fallbackActive`, `missingBindings`).
- **Hinweis zur Genauigkeit von Workers Rate-Limit-Bindings:** Laut Cloudflare-Dokumentation zählen Workers Rate-Limit-Bindings näherungsweise pro Cloudflare-Standort (Edge Location).

## 4. Einrichtung für den Betreiber (Cloudflare Dashboard / Wrangler)

Eine Vorlage ohne echte Account- oder Namespace-IDs liegt in [`wrangler.toml.example`](../../wrangler.toml.example).

1. **Bindings hinterlegen:** Im Cloudflare Dashboard unter **Workers & Pages → `opennews-app` → Settings → Bindings** (oder über `wrangler.toml`) die vier Rate-Limit-Bindings `RATE_LIMIT_API`, `RATE_LIMIT_AI`, `RATE_LIMIT_TTS` und `RATE_LIMIT_FEED_FORCE` mit eigenen positiven Ganzzahl-`namespace_id`-Werten anlegen.
2. **Umgebungsvariablen prüfen:** Unter **Settings → Environment variables** mindestens `OPENNEWS_ORIGIN=https://opennews-app.pages.dev` setzen; optional `OPENNEWS_OPTOUT_DOMAINS` oder `OPENNEWS_DIAGNOSTICS`. `OPENNEWS_TRUST_XFF` in Produktion nicht setzen.
3. **Prüfung nach dem Deployment:** `GET /api/health` aufrufen; dort sollte `rateLimit.mode` auf `"bindings"` und `rateLimit.fallbackActive` auf `false` stehen.
4. **Optionaler Edge-Schutz:** Für globale/strikte Limits über alle Edge-Standorte hinweg im Cloudflare Dashboard ergänzend **Security → WAF → Rate limiting rules** für `/api/*` und `/api/feeds/fetch` anlegen (Workers Rate-Limit-Bindings selbst werden dort nicht angezeigt).

## 5. Worker-Isolation beim Volltext-Abruf (`/api/article/extract`)

Auf dem Express-Server (`server.ts` → `src/lib/reader/articleExtractPool.ts`) läuft das HTML-Parsing (JSDOM + Readability) isoliert in einem wiederverwendbaren `node:worker_threads`-Pool, sodass komplexe oder tief verschachtelte Seiten den Haupt-Event-Loop nicht blockieren:

| Grenze / Verhalten | Umgebungsvariable | Standard | HTTP-Status bei Überschreitung |
| --- | --- | --- | --- |
| Maximale HTML-Größe | `OPENNEWS_ARTICLE_MAX_BYTES` | `1048576` (1 MiB) | `413` JSON |
| Timeout je Parse-Job | `OPENNEWS_ARTICLE_PARSE_TIMEOUT_MS` | `3000` ms (`3 s`) | `504` JSON (Worker wird beendet) |
| Parallele Worker-Threads | `OPENNEWS_ARTICLE_PARSE_CONCURRENCY` | `2` | Warteschlange |
| Maximale Warteschlange | `OPENNEWS_ARTICLE_PARSE_MAX_QUEUE` | `8` | `503` JSON mit `Retry-After: 5` |

- `GET /api/article/extract` prüft Robots-Direktiven und Paywall-Marker vor dem Einreihen in einen Worker-Thread; auf Cloudflare Pages nutzt der Endpunkt statt JSDOM den streamingfähigen `HTMLRewriter` mit demselben `1 MiB`-Limit.

## 6. Feed-Abruf: Fehlerklassen und Cache-Verhalten

`POST /api/feeds/fetch` antwortet immer mit HTTP `200` und je Feed einem Eintrag in `feedStatuses`. Statt nur `ok`/`count` meldet der Server jetzt, *warum* ein Feed fehlgeschlagen ist, damit ein Anbieter-Ausfall (z. B. ein YouTube-Feed) weder die Anzeige leert noch den Rest blockiert:

| Feld | Bedeutung |
| --- | --- |
| `errorKind` | `timeout` (5,5 s je Feed), `rate-limited` (HTTP 429), `http` (sonstiger HTTP-Fehler inkl. `status`), `network`, `invalid` (HTTP 200, aber kein Feed-Format — wird nicht gecacht) |
| `status` | Upstream-HTTP-Status, wenn bekannt |
| `retryAfterSeconds` | `Retry-After` des Anbieters (Delta-Sekunden oder HTTP-Datum, auf 1 Tag begrenzt); der Client wartet ihn bei `503` ab (bis 30 s) und zeigt die Pause an |
| `stale` + `lastSuccessAt` | Liefert der Anbieter aktuell einen Fehler, werden die Artikel des letzten erfolgreichen Abrufs mitgeliefert (`stale: true`, Zeitstempel in `lastSuccessAt`) statt einer leeren Fehlerantwort |
| — (kein Fehler, `count: 0`) | Gültiger Feed ohne neue Beiträge („keine neuen Beiträge“ ist kein Fehler) |

Verhalten je Pfad: Server (Express/Pages, geteilter Handler `src/lib/api/feedsHandler.ts`) wie oben, ein Spezial-Retry nur bei `403` mit Browser-`User-Agent`; Web-Client begrenzte Wiederholungen (`fetchWithRetry`, kein Retry bei `429`); Android-Direktabruf klassifiziert HTTP-Fehler ebenso; der Android-Hintergrunddienst (Widget/Push, Java-Parser) verwirft Status/`Retry-After` weiterhin — dort greifen nur das 25-s-Zeitbudget und der JobScheduler-Backoff. Es gibt keine zusätzlichen Polling-Intervalle: Auslöser bleiben Abo-Änderungen, manuelle Aktualisierung und die bestehenden ≥15-Minuten-Hintergrundpfade. Der wöchentliche Health-Check (`scripts/check-feeds.mjs`) prüft Feed- und Video-Pfade getrennt (inkl. Body-/Entry-Validierung) und meldet erst nach 2 aufeinanderfolgenden Ausfallwochen.

# Sicherheitsmeldungen

Melde vermutete Lücken vertraulich beim Repository-Inhaber [mixxermannipro](https://github.com/mixxermannipro). Wenn GitHub im Repository die private Meldung anbietet, nutze **Security → Report a vulnerability**. Andernfalls bitte den Inhaber über einen bestehenden Kontakt um einen vertraulichen Kanal.

Nenne die betroffene Version, den betroffenen Teil der App, die mögliche Auswirkung und die Voraussetzungen. Schwärze Zugangsdaten und persönliche Daten. Warte mit öffentlichen Details, bis die Behebung abgestimmt ist.

## Web-API, Herkunftsprüfung und Rate-Limiting

Sowohl der lokale Express-Server (`server.ts`) als auch die Cloudflare Pages Functions (`functions/api/[[path]].ts` → `src/lib/pagesApi.ts`) nutzen dieselbe gemeinsame Sicherheitslogik in `src/lib/apiCore.ts` (Details siehe [docs/operations/api-limits.md](docs/operations/api-limits.md)):

- **Herkunftsprüfung (`checkApiOrigin`):** Alle `/api/*`-Endpunkte außer `/api/health` lehnen Anfragen ohne passenden `Origin`-Header **und** ohne `Sec-Fetch-Site: same-origin` sowie fremde Origins mit HTTP `403` ab. Im Browser verhindert das Cross-Site-Aufrufe fremder Websites; gegen direkte Skript-/`curl`-Aufrufe schützt es nicht, da Nicht-Browser-Clients diese Header selbst setzen können. Die Android-App ruft die Web-API nicht auf.
- **Rate-Limiting:** Einheitliche Grenzwerte in Express und Cloudflare Pages (optional über Workers-Bindings `RATE_LIMIT_API`, `RATE_LIMIT_AI`, `RATE_LIMIT_TTS`, `RATE_LIMIT_FEED_FORCE` gemäß `wrangler.toml.example`):
  - Allgemein (`/api/*` außer `/api/health`): **65 Anfragen / Minute** (Pages-Fallback ohne Binding: **30 / Min.**)
  - Erzwungener Feed-Abruf (`POST /api/feeds/fetch` mit `force: true`): **6 Anfragen / Minute** (Pages-Fallback ohne Binding: **3 / Min.**)
  - KI-Proxy (`/api/ai/proxy`): **10 Anfragen / Minute** (Pages-Fallback ohne Binding: **5 / Min.**)
  - TTS-Proxy (`/api/tts/proxy`): **20 Anfragen / Minute** (Pages-Fallback ohne Binding: **10 / Min.**)
  - Fehlen auf Cloudflare Pages Bindings, warnt der Isolate einmalig und `GET /api/health` weist `rateLimit.fallbackActive` ohne Geheimnisse aus.
- **Unbekannte API-Pfade:** Unbekannte `/api/*`-Routen liefern auf Express und Pages für alle Methoden HTTP `404` JSON statt `index.html`.
- **Worker-isoliertes HTML-Parsing (`/api/article/extract`):** Express verlagert JSDOM-/Readability-Parsing in einen begrenzten `worker_threads`-Pool (`src/lib/articleExtractPool.ts`, Standard `1 MiB`, `3 s` Timeout, max. `2` Worker / `8` Queue mit HTTP `413`/`504`/`503` + `Retry-After`), um Event-Loop-Blockaden durch großes oder tief verschachteltes HTML zu verhindern. Pages nutzt `HTMLRewriter` mit identischem `1 MiB`-Limit.
- **SSRF- und Redirect-Schutz:** Alle ausgehenden URLs werden über `isSafeHttpUrl` (keine privaten IPs, Loopback, internen Domains oder Infrastruktur-Ports) validiert; Express erzwingt zusätzlich DNS-Pinning über `src/lib/publicHttp.ts`. Sensible Header werden bei domänenübergreifenden Weiterleitungen entfernt.
- **Kein Logging von Schlüsseln:** `redactSecrets()` maskiert gängige API-Key-Muster in Fehlerantworten. Weder Diagnose noch Proxy-Logs schreiben API-Schlüssel.
- **Web-Schlüsselspeicherung:** Im Web liegen optionale KI- und TTS-Schlüssel standardmäßig nur im flüchtigen `sessionStorage` (`src/lib/webSecretStorage.ts`). Dauerhaftes Speichern in `localStorage` erfolgt ausschließlich nach expliziter Opt-in-Einwilligung.

## KI und Quelleninhalte

OpenNews übergibt Artikel und Kurztexte als JSON in einem markierten Datenblock.
Der Auftrag an das Modell steht davor. Zusammenfassungen und Tagesüberblicke
werden vor der Anzeige oder Sprachausgabe auf Format und Länge geprüft.
Beim Tagesüberblick muss mindestens ein bekannter Quellenname vorkommen.
Diese Prüfungen begrenzen unerwartete Ausgaben. Die inhaltliche Treue der KI
zu den Quellen kann die App damit nur teilweise prüfen.

Der Test in `src/lib/aiClient.test.ts` prüft, dass ein präparierter Artikel
mit einem eingebetteten Trenner den Datenblock nicht verlassen kann.

## CI/CD-Sicherheit und GitHub Actions

- **Commit-SHA-Pinning:** Alle Drittanbieter-Actions in `.github/workflows/*.yml` sind fest auf einen geprüften 40-stelligen Commit-SHA statt auf veränderliche Tags gepinnt (`# vX` dient nur der Lesbarkeit). `.github/dependabot.yml` hält die Action-Pins im wöchentlichen Rhythmus automatisch aktuell.
- **Minimale Workflow-Rechte:** Jeder Workflow setzt als Standard `permissions: contents: read`. Erweiterte Schreibrechte sind auf den jeweiligen Job begrenzt (`issues: write` im Job `check-feeds` von `feed-health-check.yml`, `contents: write` nur bei `publish-release` in `android-test-apk.yml`, `contents: write` und `pull-requests: write` ausschließlich im Job `build-and-publish` von `play-store-release.yml` für `version.properties`, Release-Tag bzw. Fallback-PR).
- **Test-APK nicht öffentlich:** `.github/workflows/android-test-apk.yml` speichert das Debug-Build standardmäßig ausschließlich als nicht-öffentliches Workflow-Artefakt (`retention-days: 7`). Ein öffentlicher GitHub-Pre-Release der debug-signierten APK wird nur bei manuellem `workflow_dispatch` mit explizit gesetztem `publish_release: true` erstellt.

## Android-Sicherheit

- **Android-Auto-Controller (`OpenNewsAutoMediaService`):** `LibraryCallback.onConnect` erlaubt ausschließlich Android Auto (`isAutoCompanionController`), Android Automotive (`isAutomotiveController`), den Medien-Benachrichtigungs-Controller (`isMediaNotificationController`), vom System vertraute Controller (`controller.isTrusted()`) sowie die eigene App; fremde Dritt-Apps werden mit `MediaSession.ConnectionResult.reject()` abgewiesen.
- **Native SSRF- & Redirect-Härtung (`SafeHttp`):** `SafeHttp.isPublicHost` blockiert Loopback, private IPv4/IPv6-Bereiche, CGNAT, ULA, Link-Local, IPv4-mapped IPv6 sowie `.local` / `.localdomain` / `.home.arpa` / `.internal`, lehnt Steuer-/Leerzeichen ab und normalisiert Unicode-Punkte und IDN-Hosts via `IDN.toASCII` (Punycode) vor der Prüfung. Bei domänenübergreifenden Weiterleitungen entfernt `openSafeConnection` sensible Header (`Authorization`, `Cookie`, `Proxy-Authorization`, `X-Api-Key`, `X-Goog-Api-Key`).
- **Offline-Bilder via `SafeFetch`:** Auf Android werden Titelbilder beim Offline-Speichern (`src/lib/offlineArticle.ts`) nicht mehr über `CapacitorHttp.get` geladen, sondern nach `isSafeHttpUrl`-Prüfung ausschließlich über das native Plugin `SafeFetch` (`SafeHttp.openSafeConnection` + MIME-Whitelist für Rasterbilder + `readBounded`-Limit bis 2 MB).
- **Android-JUnit-Tests:** `native/android/test/OpenNewsAndroidUnitTests.java` prüft SSRF-/IDN-/Redirect-Regeln, `SafeFetch`-MIME-Filter, die Android-Auto-Controller-Allowlist sowie die AES-GCM-Helfer in `SecureSecrets`.

## Offengelegte Zugangsdaten

Widerrufe oder rotiere einen versehentlich eingecheckten Schlüssel sofort beim Aussteller. Melde den betroffenen Commit und die Art des Schlüssels vertraulich, damit der Projektinhaber die Bereinigung abstimmen kann.

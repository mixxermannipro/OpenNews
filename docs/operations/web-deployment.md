# Web-Deployment & einheitliche Versionierung

Dieses Dokument beschreibt, wie Produktwebsite (`apps/website`) und Web-App (`src/`, Pfad `/app/`) gemeinsam versioniert, gebaut, ausgeliefert und aktualisiert werden.

## 1. Einheitliche Versionsquelle (`version.properties`)

`version.properties` im Repository-Wurzelverzeichnis ist die alleinige Wahrheitsquelle für Version und Build-Nummer:

```properties
versionCode=12
versionName=0.3.1
```

Daraus beziehen alle Zielsysteme ihren Stand:

| Ziel | Quelle / Mechanismus |
| --- | --- |
| **Android-App** | [`native/android/release-version.gradle`](../../native/android/release-version.gradle) liest `versionName` und `versionCode` direkt aus `version.properties`. |
| **Web-App (`dist/`, `dist-pages/app/`)** | [`vite.config.ts`](../../vite.config.ts) injiziert `__APP_VERSION__`, `__APP_VERSION_CODE__`, `__APP_COMMIT__` und `__APP_BUILT_AT__` über [`scripts/lib/appVersion.mjs`](../../scripts/lib/appVersion.mjs) und erzeugt `/version.json`. |
| **Express-Server** | [`server.ts`](../../server.ts) liefert unter `GET /version.json` die laufende Version mit `Cache-Control: no-store`. |
| **Cloudflare Pages (`dist-pages/`)** | [`scripts/build-pages.mjs`](../../scripts/build-pages.mjs) schreibt `/version.json` und `/app/version.json` und konfiguriert `Cache-Control: no-store` bzw. `no-cache` in `_headers`. |
| **In-App-Anzeige** | Unter **Einstellungen → Über** ([`Preferences.tsx`](../../src/components/settings/Preferences.tsx)) erscheint `Version <version> · Build <commit> · <datum>`. |
| **Doku-, Link- & Manifest-Check** | [`scripts/check-docs-metrics.mjs`](../../scripts/check-docs-metrics.mjs) prüft Versionen, README-Länge, Changelog und Live-Metriken; [`scripts/check-docs-links.mjs`](../../scripts/check-docs-links.mjs) prüft alle lokalen Markdown-Links. `npm run docs:check` führt beides aus. |

## 2. Auslieferung nach Cloudflare Pages

Es stehen zwei sich ergänzende Pfade zur Verfügung:

1. **Cloudflare Pages Git-Integration (aktiv):** Jeder Push auf `main` baut `dist-pages/` über `npm run build:pages` direkt auf Cloudflare Pages und veröffentlicht Produktwebsite (`/`) sowie Web-App (`/app/`) unter `https://opennews-app.pages.dev`.
2. **GitHub Actions (`web-deploy.yml`):** Prüft `lint`, `npm test`, `docs:check` und `npm run build:pages`, archiviert `dist-pages` als Build-Artifakt und führt bei gesetzten Secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) zusätzlich `wrangler pages deploy` auf `--project-name=opennews-app` aus. Sind diese beiden Secrets nicht gesetzt, beendet sich der Schritt grün mit Hinweis auf die aktive Git-Integration.

Zusätzlich vergleicht `.github/workflows/web-version-check.yml` täglich sowie per Handauslösung (`workflow_dispatch`) die Live-Endpunkte `https://opennews-app.pages.dev/version.json` und `/app/version.json` gegen `version.properties`.

## 3. PWA Service Worker & Update-Banner

Die Web-App nutzt `vite-plugin-pwa` mit `registerType: 'prompt'` ([`vite.config.ts`](../../vite.config.ts)):

- `/version.json` ist über `navigateFallbackDenylist: [/^\/api\//, /\/version\.json$/]` und `_headers` (`Cache-Control: no-store`) vom Service-Worker-Cache ausgenommen.
- `/app/sw.js` und `/app/registerSW.js` werden mit `Cache-Control: no-cache` ausgeliefert.
- Erkennt `registerSW({ onNeedRefresh })` in [`src/main.tsx`](../../src/main.tsx) einen neuen Service Worker, erscheint am unteren Bildschirmrand ein Banner (`PWAUpdateBanner` in [`PWAInstallButton.tsx`](../../src/components/settings/PWAInstallButton.tsx)) mit den Aktionen **Neu laden** (`updateSW(true)`) und **Später**.

## 4. Gezielte CI und Abgrenzung zum Deploy

`Web CI` und `Website CI` starten für PRs gegen `main`, Pushes auf `main` und manuell. Auf einem Feature-Branch ohne PR laufen sie nicht automatisch. Die Jobnamen `web` und `website` bleiben auf PRs sichtbar, auch wenn einzelne Schritte entfallen. Keine Workflow-`paths`-Filter für diese beiden Prüfungen: Sonst kann ein als erforderlich markierter Check auf einem ausgelassenen PR offen bleiben.

| Änderung | Web-Tests, Performance, Browser | Website-Tests | Kombiniertes Pages-Bundle und Header |
| --- | --- | --- | --- |
| Nur Doku (bekannte Markdown-Dateien) | Nein | Nein | Nein |
| Nur App, API Functions oder deren Tests | Ja | Nein | Ja |
| Nur Produktwebsite | Nein | Ja | Ja |
| Beide Bereiche, gemeinsame Inputs, unklarer Vergleich oder manuell | Ja | Ja | Ja |

Doku- und Versionsprüfung laufen weiterhin im Job `web`. Bei gemeinsamen Inputs wie Root-Lockfile, `vite.config.ts`, `version.properties`, Build-Skripten und Workflow-Änderungen laufen beide Testbereiche. Der PR-Vergleich beginnt am gemeinsamen Vorfahren; ein Push vergleicht den gesamten Push-Bereich. Sind die Commits nicht lesbar, laufen alle Prüfungen.

Das beeinflusst nicht, wann Cloudflare baut. Automatische Cloudflare-Builds, der vorhandene GitHub-Deploy, IndexNow, der tägliche Versionsabgleich und Play-Veröffentlichungen bleiben unverändert. Produktwebsite (`/`), App (`/app/`), Pages Functions (`/api/*`), Header, Weiterleitungen und Versionsdateien gehören zum selben Pages-Projekt. Bevor ein zweiter Deploy-Pfad entfernt oder Cloudflares Build-Watch-Pfade eingeschränkt werden, im Projekt die Produktionsquelle, Auslieferung beider URLs, gemeinsame Build-Eingaben und den Rollback prüfen. Bei selektiven Deployments muss auch der tägliche Versionsabgleich angepasst werden, weil er derzeit die exakte SHA von `main` verlangt.

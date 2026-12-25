<div align="center">

<img src="public/pwa-512x512.png" width="104" alt="OpenNews Logo" />

# OpenNews

**Deine Nachrichten. Deine Quellen. Dein Gerät.**

Datenschutzfreundliche Nachrichten-App für RSS-, Atom-, JSON- und Podcast-Feeds — lokal personalisiert, ohne Konto und ohne Werbung.

![Version](https://img.shields.io/badge/version-0.4.1-blue?style=flat-square)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Capacitor](https://img.shields.io/badge/Capacitor-8-119EFF?style=flat-square&logo=capacitor&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-ready-5A0FC8?style=flat-square&logo=pwa&logoColor=white)

</div>

---

> [!NOTE]
> **Aktueller Stand (`0.4.1`):** Die [Web-App](https://opennews-app.pages.dev/app/) (inkl. PWA) und die [Produktwebsite](https://opennews-app.pages.dev/) sind produktiv über Cloudflare Pages nutzbar. Die Android-App steht über Google Play / AAB-Release bereit (inkl. automatisiertem Cloud-Release-Workflow mit GitHub-Release samt AAB-Anhang, siehe [docs/store/release-setup.md](docs/store/release-setup.md)). **iOS / WidgetKit** ist derzeit **nicht gebaut, nicht getestet und nicht verfügbar** (siehe [docs/platform/ios-widget.md](docs/platform/ios-widget.md)).

## Was ist OpenNews?

OpenNews bündelt Nachrichten, Videos, Podcasts und Live-Radio aus frei wählbaren Quellen in einer ruhigen Oberfläche:

- **Kein Konto, keine Cloud-Pflicht:** Quellenwahl, Reaktionen, Lesezeichen (mit Ordnern & Tags), Smart-Feeds, Gewichte und Einstellungen liegen lokal auf dem Gerät (Schema v5, 14 Tage Standard-Aufbewahrung, Quota-Schutz und vollständige JSON-Profil-Datei bis 5 MB – alle Einstellungen, Abos, Lesezeichen, Verlauf und Interessen, nie API-Schlüssel). **Geräte-Abgleich ohne Cloud** (optional, Standard aus, Issue #273): eigene Geräte im selben WLAN gleichen sich nach QR-Kopplung im Hintergrund ab – ohne Konto, ohne fremden Server, neuere Änderung gewinnt.
- **Quellen & Sprachen:** 164 vorkonfigurierte Feeds in 6 Sprachen (`de`, `en`, `fr`, `es`, `it`, `pt`), 13 Starterpakete, 72 HTTPS-Radiosender (nach Hörerzahlen 2026, Details in [`docs/features/radio-catalog.md`](docs/features/radio-catalog.md)), OPML-Import/-Export und beliebig viele eigene Feeds.
- **Suche, Offline & Eilmeldungen:** Schnelle Artikel-Volltextsuche über Titel, Vorschau, Textabsätze und offline gespeicherte Volltexte, **2-Minuten-Tagesbriefing** direkt auf *Heute*, **„Frei lesbar“**-Filter gegen Paywalls, **Offline-Paket zum Mitnehmen**, **Smart-Feeds**, direktes Quellen-Stummschalten sowie Web-Eilmeldungen (`public/sw-breaking.js`).
- **Verlässliche Feeds im Alltag:** Jeder Abruf wird unterschieden als erfolgreich, **veraltet** (letzte erfolgreiche Aktualisierung mit Zeitstempel), **vorübergehend nicht erreichbar** (inkl. Anbieter-`Retry-After`-Pause), **ungültige Daten** oder einfach **keine neuen Beiträge**. Ein defekter Feed — etwa ein YouTube-Video-Feed — leert seine Ansicht nicht komplett, bleibt mit dem letzten guten Stand sichtbar und blockiert nie die übrigen Quellen. Details: [`docs/operations/api-limits.md`](docs/operations/api-limits.md#6-feed-abruf-fehlerklassen-und-cache-verhalten).
- **Nachvollziehbarer Reader & Teilen:** Volltext für freie/öffentlich-rechtliche Quellen aktiv, Paywall-Kennzeichnung mit freien Alternativen, **Zero-API-Perspektivenvergleich („So berichten N Quellen“)**, Zeitungsmodus, Vorlesen, **Tracking-freie Links** und teilbare **Zitat-/Artikel-Karten (PNG)**.
- **Sicherheit & Datenschutz by Design:** Strenge Origin-/Same-Origin-, Rate-Limit- und SSRF-Prüfungen in Web & Cloudflare Functions (`src/lib/api/`). **Ehrlich zur Datenlage:** Im Web lädt unser OpenNews-Server die Feeds (er sieht IP-Adresse und abonnierte Quellen, speichert aber keine Zugriffsprotokolle; Direkt-Abruf nur mit deiner ausdrücklichen Bestätigung); auf Android lädt die App direkt. KI- und Vorlese-Texte gehen nur an den von dir gewählten Anbieter (bis ca. 6.000/2.800 Zeichen) – im Web kurz über `/api/ai/proxy` bzw. `/api/tts/proxy` (zustandslos, `Cache-Control: no-store`, Schlüssel/Text werden nicht gespeichert oder protokolliert), auf Android direkt an den Anbieter. **Transparenz-Log:** Die App zeigt dir lokal (Profil → Datenschutz), wann zuletzt was wohin ging – ohne Inhalte. Web-Schlüssel bleiben standardmäßig in `sessionStorage` (dauerhaft nur im Klartext im localStorage – mit deutlicher Warnung), auf Android im Keystore (`SecureSecrets`); Android-Push nutzt lokal `JobScheduler` bei explizit deaktivierten Firebase-Collection-/Analytics-Flags im Manifest. Details: [`docs/legal/datenschutz.md`](docs/legal/datenschutz.md) (Version 1.0, Stand 2026-12-12).

## Screenshots

| Heute | Für dich | Artikel-Reader | Android-Widget |
| :---: | :---: | :---: | :---: |
| <img src="apps/website/public/screenshots/heute.webp" width="190" alt="Heute mit Aufmacher" /> | <img src="apps/website/public/screenshots/fuer-dich.webp" width="190" alt="Für dich mit Empfehlungen" /> | <img src="apps/website/public/screenshots/artikel.webp" width="190" alt="Artikelansicht im Reader" /> | <img src="apps/website/public/screenshots/widget.webp" width="190" alt="Android-Homescreen-Widget" /> |

## Schnellstart (Lokal)

Voraussetzungen: **Node.js 22+**, npm 10+ (zusätzlich **JDK 21** & **Android SDK** für native Android-Builds).

```bash
git clone https://github.com/mixxermannipro/OpenNews.git
cd OpenNews
npm ci
npm run dev          # Web-App + Express-API unter http://localhost:3000
```

Produktionsbuild & Prüfung:

```bash
npm run verify         # Komplettprüfung: Lint, Tests, Build, Budget, Pages & Docs
npm run test:coverage
npm audit --omit=dev --audit-level=moderate
node scripts/perf-audit.mjs --enforce --runs=3
npm run test:e2e
```

Für die Produktwebsite im Verzeichnis `apps/website/`:

```bash
cd apps/website && npm ci && npm run verify
```

## Architektur im Überblick

```text
OpenNews/
├── src/
│   ├── App.tsx                 # Schlanke Shell, Routing & Modale
│   ├── hooks/                  # Domänen- & Speicher-Hooks
│   ├── components/             # Feature-Ordner (home, reader, media, discover, saved, sources, settings, onboarding, shell, ui)
│   ├── lib/                    # Domänenlogik (ai, api, audio, feeds, i18n, platform, reader, search, storage, ui)
│   ├── styles/                 # Geordnete CSS-Partials (tokens → accessibility, gebündelt in index.css)
│   └── types/                  # Aufgeteilte Typdefinitionen (news, feed, personalization, ai)
├── functions/api/[[path]].ts   # Cloudflare Pages Functions (/api/*)
├── server.ts                   # Express-Backend & Vite-/Produktionsserver
├── native/android/             # Capacitor-Plugins, Widget, Push (30/60 Min.), Android Auto
├── apps/website/               # Produktwebsite für Cloudflare Pages (`src/sections/` & `src/content/`)
├── e2e/                        # Playwright-Browsertests
├── scripts/                    # Pages-Build, Budget-, Doku- & Feed-Prüfung
└── docs/                       # Vertiefende Dokumentation
```

## Plattform-Status (`0.4.1`)

| Bereich | Status | Hinweis |
| --- | --- | --- |
| **Web-App & PWA** | Aktiv | Cloudflare Pages (`dist-pages/`), Service Worker mit Offline-Hinweis |
| **Android-App** | Aktiv | Capacitor 8, Widget, Push-Monitor (`30`/`60` Min.), Android Auto, Keystore |
| **Website** | Aktiv | Statischer Prerender unter `/` (`apps/website/`) |
| **iOS / WidgetKit** | Nicht verfügbar | Ungebaut und ungetestet; nur Entwurfsdateien in `native/ios/` |

Android-Build & Signierung:

```bash
npm run android:sync
cd android && ./gradlew testDebugUnitTest assembleDebug
# Release-AAB (Version-Code muss zu version.properties passen, z. B. aktuell 15):
npm run android:release -- 15
# Artefakt-Identität eines gebauten Bundles prüfen (vor jeder Veröffentlichung):
node scripts/verify-android-artifact.mjs --file build/android-release/OpenNews-15.aab
```

## Tests & Qualitätssicherung

- **Web-Unit-Tests:** 421 Tests in 71 Dateien (`npm test`, inkl. `npm run test:coverage` in der CI und Script-Tests in `scripts/lib/`)
- **Web-Komponenten-Tests:** 29 Tests in 10 Dateien (`npm run test:components`, Vitest + Testing Library)
- **Android-JUnit-Tests:** 29 Tests in `OpenNewsAndroidUnitTests.java` (`./gradlew testDebugUnitTest`)
- **Playwright E2E:** 34 Browsertests in 10 Dateien (`core-flow.spec.ts`, `news.spec.ts`, `full-walkthrough.spec.ts`, `mobile-dock-scrub.spec.ts`, `accessibility.spec.ts`, `unified-search.spec.ts`, `version-info.spec.ts`, `personalization-onboarding.spec.ts`, `settings-overhaul.spec.ts`, `offline-and-resilience.spec.ts`)
- **CI & Sicherheit:** Web-Budget-Limit (`210 KiB` gzip) & Performance-Audit (`scripts/perf-audit.mjs --enforce --runs=3`, Median), `npm audit --omit=dev`, Dependabot, per Commit-SHA gepinnte GitHub Actions mit minimalen Rechten, wöchentlicher Feed- & Video-Health-Check (Meldung erst nach 2 Ausfallwochen in Folge) & Doku-Metrik- und Linkprüfung

## Dokumentation

Alle Details zu Funktionen, API-Routen, Umgebungsvariablen, Datenschutz und Release-Ablauf sind ausgelagert:

| Dokument | Thema |
| --- | --- |
| [docs/README.md](docs/README.md) | Dokumentationsindex nach Themen (Funktionen, Design, Plattform, Recht, Store) |
| [docs/funktionen.md](docs/funktionen.md) | Vollständige Funktionsreferenz, Server-API, Env-Variablen & Speicher-Schlüssel |
| [PRODUCT.md](PRODUCT.md) | Abgrenzung Kernfunktionen (v0.4.1) vs. optionale Feature-Flags & Plattformstatus |
| [CHANGELOG.md](CHANGELOG.md) | Versionshistorie und Änderungen ab `0.2.0` |
| [docs/legal/datenschutz.md](docs/legal/datenschutz.md) | Datenschutzerklärung für Web und Android |
| [docs/operations/api-limits.md](docs/operations/api-limits.md) | API-Rate-Limits (Express vs. Pages), Fallback, `force`-Limit & `wrangler.toml.example` |
| [docs/features/artikelvolltext.md](docs/features/artikelvolltext.md) | Opt-in-Volltext, Readability, Opt-out & Offline-Kopien |
| [docs/legal/quellen-rechte.md](docs/legal/quellen-rechte.md) | Feed-Quellen, Urheberrecht, Paywalls & Takedown-Ablauf |
| [docs/features/radio-catalog.md](docs/features/radio-catalog.md) | Kuratierter Radio-Katalog (Hörerzahlen 2026), Android-Auto-Sync & Stream-Prüfung |
| [docs/product/search-quality.md](docs/product/search-quality.md) | Einheitliche mehrsprachige Suche, Benchmarks Vorher/Nachher & Transliteration |
| [docs/product/settings-map.md](docs/product/settings-map.md) | Bestandsaufnahme aller Einstellungen, neue Ordnung, Suchindex & Migrationsregeln |
| [docs/operations/performance-baseline.md](docs/operations/performance-baseline.md) | Performance-Baseline (Vorher/Nachher), Bundle-Analyse, Web Vitals & Stabilitätsmaßnahmen |
| [docs/platform/android-release.md](docs/platform/android-release.md) | Play-Store-Signierung, Android Vitals, 30/60-Min.-Intervall & Checkliste |
| [docs/platform/android-widget.md](docs/platform/android-widget.md) | Einrichtung und Größen des Android-Widgets |
| [docs/platform/ios-widget.md](docs/platform/ios-widget.md) | Hinweis zum nicht verfügbaren iOS-Status & Xcode-Referenz |
| [docs/platform/ios-entscheidung.md](docs/platform/ios-entscheidung.md) | iOS-Entscheidungsregel, Wege ohne Mac/Abo, Kosten im ersten Jahr (#278) |
| [docs/operations/web-deployment.md](docs/operations/web-deployment.md) | Einheitliche Versionierung (`version.properties`), `/version.json`, Pages-Deployment & PWA-Updates |
| [docs/design/design-hig.md](docs/design/design-hig.md) | Apple-HIG-Checkliste zu Motion, Liquid Glass, Tap-Zielen, Safe-Areas & Haptik |
| [docs/design/icon.md](docs/design/icon.md) | App-Symbol (`#2A2A2A` / `#F6F5F2`), Adaptive/Monochrome Android, iOS 18 & Vorschau |
| [SECURITY.md](SECURITY.md) | Sicherheitsmodell und Meldeweg |
| [AGENTS.md](AGENTS.md) / [CONTRIBUTING.md](CONTRIBUTING.md) | Entwicklungsregeln, Git-Workflow & Beitragsrichtlinien |

## Lizenz

Open Source, **AGPL-3.0-or-later** ([LICENSE](LICENSE), [LICENSES/AGPL-3.0-or-later.txt](LICENSES/AGPL-3.0-or-later.txt)). Copyright (c) 2026 Manuel Blasaditsch. Bis Commit `d6cd0de2ab7fe5c97678fc9a04e62d2ee5dcd839` war der Code unter [Apache-2.0](LICENSES/Apache-2.0.txt) verfügbar und bleibt es in dieser Historie. Name und Logo von OpenNews sind nicht mitlizenziert ([TRADEMARKS.md](TRADEMARKS.md)). Drittschriften und -komponenten behalten ihre jeweiligen Lizenzen ([REUSE.toml](REUSE.toml), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)). Details: [docs/licensing.md](docs/licensing.md).

---

<div align="center">

**OpenNews** · `0.4.1` · Dezember 2026

</div>

# OpenNews-Dokumentation

Hier liegt die vertiefende Dokumentation. Die Kurzfassung für den Einstieg steht in der [README](../README.md), die Versionshistorie im [CHANGELOG](../CHANGELOG.md).

## Schnell orientieren (für neue Entwickler und Agenten)

| Ich suche … | Dort liegt es |
| --- | --- |
| Web-App (React/TypeScript) | `src/` – Einstieg `src/App.tsx`, Hooks in `src/hooks/`, UI nach Features in `src/components/`, Styles in `src/styles/`, Fachlogik in `src/lib/` |
| Einstellungen & Personalisierung | `src/components/settings/Preferences.tsx`, `src/hooks/usePreferences.ts`, `src/lib/storage/preferences.ts`; Übersicht: [Einstellungen](product/settings-map.md) |
| Quellen-Katalog (Feeds) | `src/lib/feeds/catalog.ts` (164 Feeds) |
| Radio-Sender | `src/lib/audio/radioCatalog.ts` (72 Streams); Pflege: [Radio-Katalog](features/radio-catalog.md) |
| Server (Web/Dev) | `server.ts` (Express) + `src/lib/api/` (`originGuard.ts`, Handler, `publicHttp.ts`); Cloudflare: `functions/api/` + `src/lib/api/pagesApi.ts` |
| Produktwebsite | `apps/website/` (`src/sections/` & `src/content/`, `npm --prefix apps/website run verify`) |
| Android-App | `native/android/` (Quell-Plugins; `android/` wird generiert und ist gitignored) – Build: [Android-Release](platform/android-release.md) |
| Datenschutzerklärung | [legal/datenschutz.md](legal/datenschutz.md) (Version 1.0 – Repo, App-Verlinkung, Website und Store-Angaben sind dieselbe Fassung) |
| Store-Eintrag & Play-Angaben | [store/play-store-listing.md](store/play-store-listing.md) (inkl. Data-Safety-Angaben) |
| Tests | Unit: `src/lib/**/*.test.ts` & `src/hooks/*.test.ts` (`npm test`) · Komponenten: `src/components/__tests__/` (`npm run test:components`) · Browser: `e2e/` (`npm run test:e2e`) · Android: `native/android/test/` |
| Prüfen vor einem PR | `npm run verify && git diff --check` (Details im [Haupt-README](../README.md)) |

Struktur im Überblick: `src/` App-Code · `apps/website/` Produktwebsite · `functions/` Cloudflare-Endpunkte · `native/` Android/iOS-Entwürfe · `scripts/` Prüf- und Build-Skripte · `e2e/` Browser-Tests · `docs/` diese Dokumentation (nach Themen sortiert) · `public/` PWA-Assets & Icons. Generierte Ordner (`dist/`, `dist-pages/`, `android/`, `build/`, `test-results/`) sind gitignored und werden nie committed.

## Funktionen und Architektur

- [Funktionen, Architektur und Konfiguration](funktionen.md) – vollständige Funktionsreferenz, API-Routen, Umgebungsvariablen und Speicher-Schlüssel
- [Artikelvolltext](features/artikelvolltext.md) – Opt-in-Volltext, Readability und Verlagsschutz
- [Radio-Katalog](features/radio-catalog.md) – kuratierte Sender, Android-Auto-Sync und Stream-Prüfung

## Produkt und Personalisierung

- [Inhaltsranking](product/content-ranking.md) – Auswahl, Ranking und Quellenvielfalt
- [Benchmark zu Issue 72](product/benchmark-72.md) – mobile Stichprobe vom 14. November 2026
- [Suchqualität](product/search-quality.md) – mehrsprachige Suche, Tippfehlertoleranz und Transliteration
- [Einstellungen](product/settings-map.md) – Bestandsaufnahme, Gruppen, Suchindex und Migrationen
- [Monetarisierung](product/monetarisierung.md) – Planung für ein späteres OpenNews Plus

## Design

- [Apple HIG, Motion und Liquid Glass](design/design-hig.md) – Prüfliste für Bewegung, Materialien, Tap-Ziele und Haptik
- [App-Symbol](design/icon.md) – Adaptive Icons, Hell-/Dunkel-Varianten und Vorschau

## Plattform und Betrieb

- [Android-Release](platform/android-release.md) – Signierung, Play-Store-Vorbereitung und Release-Checkliste
- [Android-Widget](platform/android-widget.md) – Einrichtung, Größen und Verhalten
- [iOS-Widget](platform/ios-widget.md) – aktueller Hinweis: nicht gebaut und nicht verfügbar
- [iOS-Entscheidung](platform/ios-entscheidung.md) – Entscheidungsregel, Wege ohne Mac/Abo und Kosten (Issue #278, nur Recherche)
- [Web-Deployment](operations/web-deployment.md) – Versionierung, `/version.json`, Cloudflare Pages und PWA-Updates
- [Performance-Baseline](operations/performance-baseline.md) – Bundle-Größen, Web Vitals und Stabilitätsmaßnahmen
- [API-Limits](operations/api-limits.md) – Rate-Limits, Fallbacks und Cloudflare-Bindings

## Recht

- [Datenschutz](legal/datenschutz.md) – Datenschutzerklärung für Web und Android
- [Quellen und Nutzungsrechte](legal/quellen-rechte.md) – Feed-Rechte, Paywalls und Takedown-Ablauf

## Store und Release

- [Play-Store-Listing](store/play-store-listing.md) – deutsche und englische Store-Texte sowie Grafiken
- [Nächste Schritte in der Play Console](store/next-steps.md) – Einreichung, Testkanäle und Produktionsfreigabe
- [Release-Pipeline einrichten](store/release-setup.md) – GitHub Secrets und Google-Play-Service-Account
- [Beta-Validierung](store/beta-validation.md) – Prüfplan für Android-Test und geschlossene Beta

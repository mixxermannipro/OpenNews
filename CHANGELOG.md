# Changelog

Alle wesentlichen Änderungen an **OpenNews** werden in dieser Datei dokumentiert. Das Format orientiert sich an [Keep a Changelog](https://keepachangelog.com/de/1.1.0/) und [Semantic Versioning](https://semver.org/lang/de/).

## [Unreleased]

### Geändert
- **Lizenzkonsistenz (AGPL-3.0-or-later):** Einheitlicher kanonischer Wortlaut „Open Source (AGPL-3.0-or-later)“ in Store-Texten, Website-Fußzeilen (mit LICENSE-Link), JSON-LD, App-Über-Bereich (inkl. Link zu den Drittlizenzen) und `llms.txt`. Neue Prüfungen `npm run license:check`, `npm run notices:check` und REUSE-Check in der CI, generierte `THIRD_PARTY_NOTICES.md`, Doku unter `docs/licensing.md` sowie DCO-Checkbox im PR-Template und DCO-CI-Check (Bots/Inhaber ausgenommen). LICENSE-Texte und Historie unverändert.

## [0.4.1] - 2026-12-15

### Hinzugefügt
- **Alltags-Verlässlichkeit:** klassifizierte Feed-Fehler (Timeout, Anbieter-Limit mit Retry-After, ungültige Daten) mit Stale-Cache und Zeitstempel statt leerer Fehleransichten, Video-Health-Check mit Fehlerschwelle, Release-Artefakt-Verifikation vor der Veröffentlichung (Version/Commit im Bundle), Dock-Rückkehr nach kurzem Scroll-up mit Fokus-Reveal, axe-Accessibility-Checks, zentrale Perf-Budgets mit Median-Messung.

## [0.4.0] - 2026-12-14

### Hinzugefügt
- **2-Minuten-Tagesbriefing auf `Heute`:** Inline-Briefing direkt über dem Feed (rein lokal via `synthesizeLocalBriefing`), mit direktem Start der Audio-Wiedergabe und „Erledigt“-Status für den Tag.
- **Zero-API-Perspektivenvergleich & 1-Klick-Folgen im Reader:** Zeigt bei Mehrfachberichten direkt im Artikel-Reader ohne API-Schlüssel, wie andere Quellen berichten (inkl. Frei-lesbar-Status, Länder-Badge und Fokus-Stichwörtern), plus direktem Folgen-Button im Reader-Kopf.
- **Tracking-freie Share-Links & Teilbare Bild-Karten (PNG):** Entfernt beim Teilen automatisch bekannte Tracking-Parameter (`utm_*`, `fbclid`, `gclid`, `si` etc.) und erzeugt lokal per Canvas (lazy-loaded) teilbare Zitat- und Artikel-Karten im Hell-/Dunkel-Design.
- **Alltags-Entschlackung & Paywall-frei-Filter:** Artikelkarten auf drei ruhige Aktionen reduziert (`Gefällt mir`, `Merken`, `···`-Menü); wiederholte Standard-Hinweise im Feed entfernt; 1-Klick-Filter **„Frei lesbar“** auf der Startseite und in den Einstellungen (zieht bei Mehrfachberichten automatisch freie Alternativen nach vorne); dynamischer Regionsfilter passend zum gewählten Land statt hartcodiertem „Bayern“; schmale Lesezeichen-Organisationspille im Reader; direkter **„Sofort loslegen“**-Schnellstart beim ersten Start.

### Hinzugefügt
- **Profil vollständig + Geräte-Abgleich ohne Cloud (#273):** Profil-Export/Import (Schema v3) enthält jetzt alle Bereiche (Reader, Design, Benachrichtigungen, KI-/Vorlese-Einstellungen ohne Schlüssel, Verlauf, Quellen-Stände). Neuer opt-in Mehrgeräte-Abgleich im selben WLAN per QR-Kopplung (kein Konto, keine Cloud); neuere Änderung gewinnt, Löschungen bleiben 90 Tage markiert.
- **Datenschutz final + Transparenz (#274):** Datenschutzerklärung Version 1.0 ohne Platzhalter (Verantwortlicher, Hosting, Logs höchstens 30 Tage, Rechtsgrundlagen/Empfänger/Länder) – dieselbe Fassung in Repo, App, Website und Store-Angaben. Ehrlicher Feed-Abruf (Web über eigenen Server, Android direkt; Direkt-Fallback nur mit ausdrücklicher Bestätigung), Klartext-Warnung für dauerhafte Web-Schlüssel, optionale Passphrase-Verschlüsselung des Backups und lokales Transparenz-Log ohne Inhalte.
- **Volltextsuche, Smart-Feeds, Offline-Paket & Explore (#284):** Volltextsuche über alle Artikel (Titel, Vorschau, Absätze, Offline-Volltexte) mit Treffer-Hervorhebung; Smart-Feeds (eigene benannte Ansichten); Offline-Paket zum Mitnehmen (bis zu 25 Artikel, automatisches Nachladen); Lesezeichen mit Ordnern & Tags; erklärende Feed-Hinweise mit Quellen-Stummschaltung; visuelle Explore-Ansicht; Standard-Aufbewahrung auf 14 Tage (Schema v5).
- **Web-Eilmeldungen (#284):** Echte Breaking-News-Alerts per Service-Worker (`sw-breaking.js`) mit Periodic Background Sync, auch bei geschlossener App.

### Geändert
- **Feed-/Stream-Gesundheit (#260):** Les-Échos-Abruf mit Browser-Kennungs-Fallback bei 403; Health-Check robuster (HEAD-5xx-Fallback, Stream-Wiederholungsprüfung); abgeschalteten RTVE-Feed durch El Español ersetzt.
- **Heute & Reader (#282):** Überarbeiteter Einstieg, lesbarer Aufmacher, neues Ranking und mehr Reader-Transparenz. Für freie Quellen wird der Volltext jetzt standardmäßig geladen (statt bislang reines Opt-in).
- **Einstellungen vereinfacht & vereinheitlicht (#283):** Sprache, Schrift/Aussehen und Themen jeweils nur noch an einer Stelle; Redaktionsprofil und Feed-Format-Schalter entfernt; sieben Feature-Flags durch einen einzelnen „Medien ausblenden"-Schalter ersetzt; Entwickler-Optionen gebündelt; Android-Auto-Einstellungen nur bei tatsächlicher Nutzung; Migration v4.
- **AppVersion-Konstanten auf 0.3.2/13 angleichen (#285).**

## [0.3.2] - 2026-12-11

### Geändert
- **Capacitor auf 8.6.3 zurückgesetzt:** Capacitor 9 verlangt Node ≥ 24; der Play-Store-Release-Workflow läuft auf Node 22 und scheiterte bei `npm ci` mit `EBADENGINE`. Die Pakete `@capacitor/android`, `@capacitor/core`, `@capacitor/ios` und `@capacitor/cli` stehen wieder auf 8.6.3 (Stand des Releases 0.3.0).
- **GitHub-Release im Play-Store-Workflow:** Nach erfolgreichem Play-Upload legt der Workflow jetzt zusätzlich einen GitHub-Release mit Tag `v<versionName>` und dem signierten `.aab` als Anhang an.

## [0.3.1] - 2026-12-11

### Geändert
- **Neue Produktwebsite-Landing Page (`apps/website/`):** Die Startseite erstrahlt in einem redaktionellen Design mit Live-Showcase der App-Ansichten (Heute, Entdecken, Medien), Desktop-/Mobil-Umschalter, 3D-Bühne, Vergleichs-Slider (klassische Webseite vs. Lesemodus), Quellen-Mix-Playground, PWA-Installations-Anleitung und FAQ-Akkordeon. Der Darstellungsumschalter speichert die Wahl lokal (`data-theme`, Schlüssel `opennews-theme`) und wird beim ersten paint aus gespeichertem Wert oder Systempräferenz gesetzt. Die Startseite erhält strukturierte Daten (`WebSite`, `SoftwareApplication`, `FAQPage` als `@graph`), `theme-color`-Metas und Keywords; Inhalte bleiben auch ohne JavaScript statisch lesbar. Die alte Startseite mit Feed-Demo entfällt, die Rechtsseiten bleiben eigene Seiten. Passende E2E-Spezifikation und Tests aktualisiert; `docs/legal/quellen-rechte.md` auf 72 Live-Radiostreams korrigiert.

## [0.3.0] - 2026-12-08

### Geändert
- **Aufgeräumte Repository-Struktur:** Die Dokumentation ist nach Themen sortiert (`docs/design/`, `docs/features/`, `docs/legal/`, `docs/operations/`, `docs/platform/`, `docs/product/`, `docs/store/`) und über einen neuen [Dokumentationsindex](docs/README.md) erreichbar. Verwaiste Screenshots und alte AI-Studio-Mockups wurden entfernt, die veraltete Launcher-Anleitung aus der Release-Dokumentation gestrichen. `npm run docs:check` prüft jetzt Metriken und alle lokalen Markdown-Links; `npm run clean` und `npm run clean:android` entfernen reproduzierbare Build-Artefakte.
- **Apple-HIG-Feinschliff ohne Redesign (#241):** Einheitliche Bewegungs-Tokens, symmetrische Sheet-/Reader-Übergänge, optionale View Transitions, dezentes Liquid Glass auf schwebenden Ebenen (inkl. `prefers-reduced-transparency` und `data-glass="off"`), 44×44-Tap-Ziele, Safe-Areas und abschaltbare Android-Haptik über `OpenNewsHaptics`; vollständige Prüfliste in [`docs/design/design-hig.md`](docs/design/design-hig.md).
- **Performance, Ladezeit und Stabilität (#242):** Lazy geladene Sprachdateien, Frühstart von IndexedDB und erstem Feed-Batch, Web Worker für Ranking/Clustering, `React.memo`/`startTransition`, Brotli/Gzip im Produktionsserver, PWA-Caching und ein neues CI-Gate (`scripts/perf-audit.mjs --enforce`); Messbericht in [`docs/operations/performance-baseline.md`](docs/operations/performance-baseline.md).
- **Aufgeräumte, durchsuchbare Einstellungen (#244):** Klare Gruppen (Inhalte, Quellen, Audio & Sprache, Benachrichtigungen, Darstellung, Lesen, KI, Daten & Datenschutz, Über), eingeklappter Erweitert-Bereich und mehrsprachige Einstellungs-Suche; Bestandsaufnahme in [`docs/product/settings-map.md`](docs/product/settings-map.md).
- **Personalisierung nach Land, Sprachen und Formaten (#247):** Kurzes Erststart-Onboarding, regionale Radio-/Quellenauswahl, gelernte Format- und Regionsgewichte, „Mehr aus anderen Ländern“ sowie unverbindliche Abbestell-Vorschläge — alle Signale bleiben lokal.
- **Mobile Navigationspille mit iOS-26-Wisch-Geste (#240):** Das mobile Glas-Dock (`MobileDock.tsx`, `src/lib/dockScrub.ts`) unterstützt jetzt kontinuierliches Gedrückthalten und Hin-und-her-Wischen über die Tabs mit persistenter Auswahlpille, CSS-`linear()`-Federeasing, Drück-Vergrößerung (`1.06×`), Haptik-Tick (`navigator.vibrate(5)`), Scroll-Hide-Schutz während der Geste und Abbruch-Wiederherstellung bei unveränderter Tastatur- und Reduced-Motion-Unterstützung.
- **Einheitliche & mehrsprachige Quellensuche (#246):** Gemeinsamer Vorab-Suchindex über alle Radiosender, Nachrichten-, Podcast-, Video- und eigenen Quellen (`src/lib/unifiedSearch.ts`, `src/lib/textTransliteration.ts`) mit Typ-Badges, Direktabspielen für Radio in *Entdecken*, Tippfehler-Toleranz (Damerau-Levenshtein), bidirektionaler Transliteration (Arabisch, Kyrillisch, Griechisch, Türkisch, Umlaute), kuratierten Alias-Listen, lokalem Nutzungsranking, leerer Vorschlagsleiste und „Meintest du …?“ / „Eigene Quelle / URL hinzufügen“. Benchmark-Report unter [`docs/product/search-quality.md`](docs/product/search-quality.md).
- **Dynamisches & neutralgraues App-Symbol (#248):** Kachelhintergrund von `#020204` auf neutrales Dunkelgrau (`#2A2A2A`) passend zu modernen Dunkelmodus-Apps umgestellt. Einheitliche Vektorquelle (`assets/icon/`) generiert deterministisch per `npm run icons:generate` Web/PWA-Icons (`any` + `maskable` 80 %), adaptives Hell/Dunkel-Favicon (`public/icon.svg`, `apps/website/public/favicon.svg`), duale `theme-color`-Meta-Tags (`#f6f5f2` / `#2a2a2a`), Android-Adaptive-Ressourcen inkl. `<monochrome>`-Ebene (Android 13+ Themed Icons) sowie iOS-18-`AppIcon.appiconset` (`any`, `dark`, `tinted`). Siehe [`docs/design/icon.md`](docs/design/icon.md).
- **Modernisierter Radio-Katalog (#245):** 72 HTTPS-Sender nach Hörerzahlen 2026 (u. a. Radio Arabella München, Arabella Bayern, Radio Arabella Wien, Antenne Bayern, Kronehit, SRF 1, Heart/Capital UK); 15 Nischen-/Dubletten-Sender entfernt. Android-Auto-Katalog wird per `npm run radio:sync-android` aus dem Web-Katalog erzeugt, ein wöchentlicher Stream-Check (`scripts/check-radio-streams.mjs`) läuft im Feed-Health-Workflow. Die Senderliste sortiert nach lokalen Abspielzählern, zeigt standardmäßig 12 Sender mit „Mehr Sender“ und lässt sich unter **Einstellungen → Datenschutz** zurücksetzen.
- **Aktuelle KI- & TTS-Modellauswahl (#234):** Abgekündigte Modell-IDs durch aktuelle Anbieter-Modelle ersetzt (`claude-haiku-5-5` / `claude-sonnet-5-5` / `claude-opus-5-5`, `gpt-6-luna` bis `gpt-6.2-astra`, `gpt-audio-1.5` über `/v1/chat/completions`, `gemini-flash-latest` / `gemini-3.8-flash`, `mistral-*-latest`, `google/gemini-3.8-flash`, `kokoro`); bestehende lokale Konfigurationen werden automatisch unter Beibehaltung der API-Schlüssel migriert (`migrateAIConfig`, `migrateTTSConfig`), Reasoning-Modelle (`gpt-5*`, `gpt-6*`, `o1`/`o3`/`o4`) verzichten auf `temperature`.
- **Relizenzierung auf AGPL-3.0-or-later:** Wechsel von „Source Available“ / `UNLICENSED` auf die Open-Source-Lizenz **AGPL-3.0-or-later** (`LICENSE`, `LICENSES/AGPL-3.0-or-later.txt`, `package.json`, `apps/website/package.json`). Bis Commit `d6cd0de2ab7fe5c97678fc9a04e62d2ee5dcd839` bleibt die Historie unter `Apache-2.0`.
- **Beitragsmodell (DCO):** `CONTRIBUTING.md` auf das Developer Certificate of Origin (`git commit -s`) umgestellt.

### Hinzugefügt
- **REUSE- & Marken-Dokumentation:** `REUSE.toml`, `LICENSES/OFL-1.1.txt` für die Web-Schriften sowie `TRADEMARKS.md` (Name und Logo von OpenNews bleiben geschützt).
- **AGPL-§13-Quellcode-Link:** Link „Quellcode“ auf das GitHub-Repository (konfigurierbar über `VITE_SOURCE_URL` in `.env.example`) im Website-Footer sowie in der App unter **Einstellungen → Über** (Web und Android).

## [0.2.1] - 2026-12-07

### Hinzugefügt
- **Einheitliche Versionsquelle (`version.properties`):** App-Version (`0.2.1`, Build `10`) wird zentral in `version.properties` gepflegt und beim Build automatisch in `package.json`, `apps/website/package.json`, `/version.json` sowie **Einstellungen → Über** ausgespielt.
- **PWA-Update-Hinweis & Web-Deployment:** Service Worker nutzt `registerType: 'prompt'` mit sichtbarem Update-Banner (`Neue Version verfügbar` / `Neu laden`) und speist `/version.json` (`Cache-Control: no-store`); neue Workflows `web-deploy.yml` und `web-version-check.yml` sowie Doku in `docs/operations/web-deployment.md`.

## [0.2.0] - 2026-11-26

### Hinzugefügt
- **Schlankere Architektur & Modularisierung:** Auslagerung zentraler App-Hooks (`usePreferences`, `useSources`, `useAIConfig`, `useReaderSettings`, `useNotifications`), fokussierter Reader-Komponenten (`src/components/reader/`), Einstellungs-Module (`src/components/settings/`), benutzerdefinierter Quellen (`src/components/sources/`) sowie sprachspezifischer Wörterbücher (`src/lib/locales/de.ts`).
- **Speicher-Resilienz & Schema-Migrationen:** Neue Speicher-Schicht (`src/lib/storage.ts`, `src/lib/storageMigrations.ts`) mit Schema-Version `2`, automatischer Bereinigung bei `QuotaExceededError` inkl. Nutzerhinweis, LRU-Begrenzung im KI-Cache und 5-MB-Backup-Validierung.
- **Konfigurierbare Feature-Flags:** Optionale Module (`dailyBriefing`, `liveRadio`, `clips`, `weeklyReview`, `cloudTts`, `pushMonitor`, `androidAuto`) lassen sich über `src/lib/featureFlags.ts` und die Einstellungen einzeln aktivieren oder deaktivieren, während Kernfunktionen (Quellen, Feed, Reader, Personalisierung, Widget, Sicherung) dauerhaft aktiv bleiben (`PRODUCT.md`).
- **Sicherheit & API-Parität:** Gemeinsamer API-Kern (`src/lib/apiCore.ts`) für Cloudflare Pages Functions und Express mit strenger Origin-/Fetch-Metadata-Prüfung, Rate-Limiting, SSRF-/Redirect-Schutz, Secret-Redaction, Verlags-Opt-out/Paywall-Respekt (`src/lib/publisherPolicy.ts`) und explizitem Quellen-Opt-in für den Artikelvolltext.
- **Flüchtiger Web-Schlüsselspeicher:** Im Web werden API-Schlüssel standardmäßig nur in `sessionStorage` gehalten (`src/lib/webSecretStorage.ts`); dauerhaftes Speichern im Browser ist opt-in.
- **Native Android-Härtung & Tests:** Anonymisierte lokale Fehlerzähler (`NativeDiagnostics.java`), Abfangen unerwarteter Ausnahmen in Widget-, Push- und Android-Auto-Diensten, zusätzliche JUnit-Tests sowie Dokumentation zu Android Vitals und 30/60-Minuten-Intervallen (`docs/platform/android-release.md`).
- **Qualität & Dokumentation:** Durchgehender E2E-Kernablauf (`e2e/core-flow.spec.ts`), `npm run test:coverage` in der CI, automatischer Feed-Gesundheits-Check (`scripts/check-feeds.mjs`), rechtlicher Leitfaden (`docs/legal/quellen-rechte.md`), detaillierte Funktionsreferenz (`docs/funktionen.md`) und Doku-Metrikprüfung (`scripts/check-docs-metrics.mjs`).

### Geändert
- **Stromsparendes Push-Intervall:** Das Hintergrund-Intervall für den Android-Push-Monitor unterstützt nun stromsparende feste Werte von `30` oder `60` Minuten.
- **Plattform-Transparenz:** Expliziter Hinweis in App-Produktbeschreibung, Dokumentation und Website, dass **iOS / WidgetKit** derzeit ungebaut und nicht verfügbar ist.
- **Abhängigkeiten & Node-Version:** Node.js `>=22` in `package.json`/`.nvmrc`/`.npmrc` festgeschrieben, Build-Tools in `devDependencies` verschoben, ungenutztes `@google/genai` entfernt, Dependabot und `npm audit --omit=dev` aktiviert.

## [0.1.0-alpha.1] - 2026-11-21

### Hinzugefügt
- Erste öffentliche Vorabversion von OpenNews für Web/PWA und Android (Capacitor 8) mit 165 kuratierten RSS-/Atom-/JSON-/Podcast-Feeds, 50 Live-Radiosendern, Reader mit Vorlesen, lokalem Ranking, Tagesüberblick, Android-Homescreen-Widget und Android Auto.

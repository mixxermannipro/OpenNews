# OpenNews – Funktionen, Architektur und Konfiguration (`0.4.0`)

Diese Referenz dokumentiert alle Funktionen, Verzeichnisse, Speicher-Schlüssel, Umgebungsvariablen und API-Endpunkte von OpenNews.

## Funktionsübersicht

| Bereich | Umfang |
| --- | --- |
| **Quellen** | 164 vorkonfigurierte Feeds in 6 Sprachen (DACH, UK/US/Global, Frankreich, Spanien/Lateinamerika, Italien, Portugal/Brasilien) inkl. YouTube-Kanälen, Shorts & Podcasts sowie 13 Starterpaketen und beliebig vielen eigenen Feeds; keine Vorauswahl |
| **Quellensuche & OPML** | Gewichtete Relevanzsuche nach Medium, Domain, Region, Sprache, Thema und Format; Domain-, YouTube-Kanal- und Fallback-Erkennung (`src/lib/feeds/feedDiscovery.ts`); Fehlerfilter, Neuversuch & direkter Volltext-Opt-in; OPML-Import & -Export (`src/lib/feeds/opml.ts`) |
| **Mehrsprachigkeit** | 6 App-Sprachen (`de`, `en`, `fr`, `es`, `it`, `pt`) mit automatischer Systemerkennung und lokalisierten Datumsformaten |
| **Feed-Formate** | RSS 2.0, RSS 1.0/RDF, Atom 1.0, JSON Feed 1.0/1.1, Podcast-Feeds (`src/lib/feeds/rssParser.ts`) |
| **Volltextsuche** | Schnelle lokale Suche über alle geladenen Artikel (Titel, Vorschau, Absätze, offline gespeicherte Volltexte, Autor, Quelle, Schlagwörter) in *Entdecken* (`src/lib/search/articleSearch.ts`) mit hervorgehobenen Textausschnitten (`<mark>`) und Angabe des Fundorts |
| **Startseite** | **Heute** (breites Desktop-Layout mit nummeriertem Aufmacher `01`, Schlagzeilen `02–06`, **Inline-2-Minuten-Tagesbriefing** über `DailyBriefingCard.tsx` mit Auto-Vorlesen & „Erledigt“-Status, dynamischem Regionalfilter passend zur gewählten Nutzerregion, Ressortfiltern, **„Frei lesbar“**-Paywall-Filter & Dubletten-Clustern), **Für dich** (48 h, lokal personalisiert), **Neueste** (streng chronologisch), **Smart-Feeds** (eigene gespeicherte Ansichten nach Quellen, Themen, Stichwörtern, Ungelesen, Eilmeldung, Offline), **Offline-Paket zum Mitnehmen** (*„Alle neuen Artikel für unterwegs laden“* inkl. Fortschritt, Abbruch & optionalem automatischem Nachladen), gezielte Feed-Hinweise bei Eilmeldungen/Mehrfachberichten/Interessen (`src/lib/feeds/feedExplain.ts`), entschlackte Artikelkarten (`Gefällt mir`, `Merken`, `···`-Menü inkl. Quellen-Stummschalten), Gelesen-/Ungelesen-Schalter („Alle als gelesen“), Pull-to-Refresh, Wischgeste „Weniger davon“, Desktop-Suche (`/`), Tastaturkürzel (`?`, `j`/`k`/`Enter`/`r`) |
| **Personalisierung & Onboarding** | Geführter Erststart (inkl. 1-Klick-Schnellstart **„Sofort loslegen“** direkt auf Schritt 1; Land/Region automatisch vorgeschlagen, Inhalts-Sprachen, gewünschte Formate Text/Audio/Video/Radio) setzt passende Start-Quellen und Radio-Favoriten (auch bei „Einrichtung überspringen“ sofort ein lesbarer Standard-Feed); Likes, Dislikes, Lesezeichen, Lesezeit, Audio-/Radio-Wiedergabe und schnelle Clip-Skips passen lokale Themen-, Quellen-, Format- und Regionsgewichte an (21-Tage-Zerfall; „Neueste“ bleibt chronologisch); unverbindliche Abbestell-Vorschläge nach 21 Tagen ohne Öffnen sowie „Für dich“-Quellenvorschläge |
| **Gespeichert & Rückblick** | Desktop-Schnellzugriff, Suche, Themen-/Quellenfilter, **Lesezeichen-Ordner** (*Arbeit*, *Urlaub*, *Später lesen* sowie eigene Ordner) und **Tags** (auch direkt im Reader zuweisbar), sortierbare Leseliste, Zitate mit eigenen Notizen (Markdown-Export, **PNG-Bild-Karten** & In-App-Öffnen) und lokaler On-Device-Wochenrückblick ohne API-Pflicht (optional KI-veredelt) |
| **Artikel-Reader** | **Volltext standardmäßig für freie/öffentlich-rechtliche Quellen aktiv** (Opt-out pro Quelle, Opt-in für übrige Quellen), ehrliche Paywall-Kennzeichnung („Nur bei der Quelle lesbar“) mit freien Alternativen, **Zero-API-Perspektivenvergleich („So berichten N Quellen“)** mit Fokus-Stichwörtern (`src/lib/ai/perspectiveAnalysis.ts`), **1-Klick-Folgen** im Reader-Kopf, **Tracking-freie Share-Links** (`src/lib/platform/cleanShareUrl.ts`) & **Zitat-/Artikel-Karten als PNG** (`ShareCardModal.tsx`, `src/lib/platform/shareCard.ts`), echte lokale Zusammenfassung bzw. transparente „Vorschau“, KI-Dialog mit **Zusammenfassen** & **Fragen** sowie gebündeltem Menü *Weitere KI-Werkzeuge*, einheitliches Design & Schriftgröße, Lesefortschritt, **Zeitungsmodus**, Zitate/Markierungen und Lese-Warteschlange |
| **Vorlesen (TTS)** | Szenario-bezogene Stimmen (**Artikel**, **Tagesüberblick**, **Fokus**) mit Systemstimme (offline) oder optionalem eigenem API-Key (Google Gemini, OpenAI, ElevenLabs, Custom HTTPS) |
| **Video, Audio & Radio** | Medien-Hub (`Alle`, `Video`, `Audio`, `Radio`, `Clips`), 72 geprüfte HTTPS-Radiosender (`src/lib/audio/radioCatalog.ts`), Vorauswahl nach gewähltem Land/Sprachen mit einklappbarem Bereich „Mehr aus anderen Ländern“, Weiterhören-Regal, persistenter Mini-Audio-Player inkl. Schlaftimer, ausklappbarem „Aktuell läuft“-Panel (Shownotes & bearbeitbare Warteschlange), Vollbild-Clips-Feed; optional über einen einzelnen Schalter *Medien ausblenden* ausblendbar |
| **Optionale KI & Briefings** | Lokale Artikeltyp-Erkennung, Clickbait-Filter, Story-Radar, Tagesüberblick ohne API-Key; 2–3 sichtbare KI-Einstiege (**Zusammenfassen**, **Fragen** im Reader, **Wochenrückblick** unter *Gespeichert*), restliche KI-Werkzeuge gebündelt im Reader-Menü *Weitere KI-Werkzeuge* |
| **Einstellungen & Suche** | Vereinfachte Gruppen (*Inhalte & Sprache*, *Quellen*, *Audio & Sprache*, *Benachrichtigungen*, *Aussehen & Lesen*, *KI (optional)*, *Daten & Datenschutz*, *Über*), mehrsprachige Einstellungs-Suche (`src/lib/search/settingsSearch.ts`), einzelner *Kompaktmodus*-Schalter, einzelner *Medien ausblenden*-Schalter, automatisches Offline-Nachladen & Verwaltung stummgeschalteter Quellen, themengefilterte Eilmeldungen (im Web inkl. Service Worker `public/sw-breaking.js` & Periodic Background Sync wo unterstützt), Android Auto nur bei tatsächlicher Nutzung sichtbar, und eingeklappte *Entwickler-Optionen* für eigene Endpunkte, dauerhafte Web-Schlüssel & Diagnose (`docs/product/settings-map.md`) |
| **Android & Widget** | Capacitor-8-WebView, `SecureSecrets` (Android Keystore AES-256-GCM), `OpenNewsHaptics` (systemnahe Haptik für Umschalter, Speichern & Tab-Wechsel, abschaltbar), scrollbares Homescreen-Widget mit LRU-Thumbnail-Cache, Android Auto (`OpenNewsAutoMediaService`) und stromsparender Push-Monitor (`30`/`60` Min.) |
| **Speicher, Sicherung & Geräte-Abgleich** | Speicher-Schema `5` / Profil-Schema `3` (`storageMigrations.ts`, `deviceBackup.ts`): Quota-Bereinigung (`storage.ts`), automatische Entfernung toter Einstellungen sowie vollständiger JSON-Profil-Export/-Import bis 5 MB (alle Einstellungen, Quellen-Abos, Lesezeichen, Verlauf, Interessen; streng ohne API-Schlüssel). **Geräte-Abgleich ohne Cloud** (`deviceSync.ts`, Standard aus): nach QR-Kopplung Abgleich der eigenen Geräte im selben WLAN über ein selbst betriebenes Ziel-Gerät (Token, nur RAM) oder per Datei; neuere Änderung gewinnt, Löschungen bleiben 90 Tage markiert |

**Aufbewahrung:** 2, 4, 7, 14, 30 oder 90 Tage (Standard **14**), maximal **420** Beiträge im Speicher.

## Projektstruktur

- `src/App.tsx`: Schlanke App-Shell, die zentrale Hooks und Overlays verdrahtet.
- `src/hooks/`: Domänen- & Speicher-Hooks (`useFeedEngine.ts`, `useAudioSession.ts`, `useAudioPlayback.ts`, `useSpeechEngine.ts`, `useDeviceSync.ts`, `usePersonalizationState.ts`, `useUserCollections.ts`, `useOfflinePack.ts`, `useNativeBridges.ts`, `useThemeAndMotion.ts`, `useAppNavigation.ts`, `useBackupRestore.ts`, `useGlobalShortcuts.ts`, `usePreferences.ts`, `useSources.ts`, `useAIConfig.ts`, `useReaderSettings.ts`, `useNotifications.ts`, `useArticleStorage.ts`, `useLocalStorage.ts`, `usePWAInstall.ts`, `useShareFeedback.ts`, `useDismissible.ts`).
- `src/components/`: Feature-Ordner (`home/`, `reader/`, `media/`, `discover/`, `saved/`, `sources/`, `settings/`, `onboarding/`, `shell/`, `ui/`) und Komponententests (`__tests__/`).
- `src/lib/`: Domänenmodule (`ai/`, `api/`, `audio/`, `feeds/`, `i18n/` + `locales/`, `platform/`, `reader/`, `search/`, `storage/`, `ui/`).
- `src/styles/` & `src/types/`: Modularisierte CSS-Partials (gebündelt in `src/index.css`) sowie Typmodule (`news.ts`, `feed.ts`, `personalization.ts`, `ai.ts`).
- `functions/api/[[path]].ts` & `server.ts`: Gemeinsamer `/api/*`-Endpunkt für Cloudflare Pages Functions und Express.
- `native/android/`: Native Android-Erweiterungen, Widget, Push-Monitor, Android Auto, `OpenNewsHaptics.java`, `NativeDiagnostics.java` und JUnit-4-Tests (`native/android/test/OpenNewsAndroidUnitTests.java`).
- `apps/website/`: Produktwebsite für Cloudflare Pages (`npm run verify`).
- `scripts/`: `build-pages.mjs`, `check-web-budget.mjs`, `check-docs-metrics.mjs`, `check-docs-links.mjs`, `check-feeds.mjs`, `verify-android-artifact.mjs`, `perf-audit.mjs`, `push-news.ts`.
- `e2e/`: Playwright-Browsertests (`core-flow.spec.ts`, `news.spec.ts`, `full-walkthrough.spec.ts`, `mobile-dock-scrub.spec.ts`, `unified-search.spec.ts`, `version-info.spec.ts`, `personalization-onboarding.spec.ts`, `settings-overhaul.spec.ts`, `offline-and-resilience.spec.ts`).

## Server-API (`/api/*`)

| Methode | Route | Eingabe | Ausgabe |
| --- | --- | --- | --- |
| `GET` | `/api/health` | — | `{ ok: true, service: "OpenNews", runtime, rateLimit }` |
| `POST` | `/api/feeds/fetch` | `{ feeds: NewsSource[], force?: boolean }` | `{ articles, feedStatuses }` (inkl. `ETag`/`If-Modified-Since`/HTTP `304`, Concurrency max. 5) |
| `GET` | `/api/feeds/discover?q=` | URL oder Domain | `{ discovered: [{ name, url, format }] }` |
| `GET` | `/api/media/transcript?url=` | Transkript-URL (VTT/SRT/Text) | `{ text }` oder `{ error }` |
| `GET` | `/api/article/extract?url=` | Artikel-URL (optional `title`) | `{ paragraphs, headingIndexes, ogImage, unavailable?, blockedWall?, optOut? }` (ohne Server-Volltext-Cache) |
| `POST` | `/api/ai/proxy` | `{ provider, apiKey, model, prompt, customEndpoint?, expectJson? }` | `{ text }` oder `{ error }` |
| `POST` | `/api/tts/proxy` | `{ provider, apiKey, model, voice, text, stylePrompt?, speed?, language?, customEndpoint? }` | Binär-Audio oder `{ error }` |
| `GET` / `POST` | `/api/diagnostics` | `{ event }` | `{ enabled }` bzw. `204` (nur aktiv mit `OPENNEWS_DIAGNOSTICS=1`) |
| `POST` | `/api/sync/enable` | `{ token }` | `{ ok, lanAddresses, port }` – schaltet das Sync-Ziel auf diesem Gerät ein (nur RAM, Issue #273) |
| `POST` | `/api/sync/disable` | `{ token }` | `{ ok }` – beendet das Sync-Ziel und löscht das Dokument |
| `GET` | `/api/sync/document` | `Authorization: Bearer <token>` | SyncDocument oder `{ empty: true }` |
| `PUT` | `/api/sync/document` | `Authorization: Bearer <token>`, SyncDocument (max. 10 MB) | `{ ok }` (wird streng validiert, ohne API-Schlüssel) |

**Schutzgrenzen:** Beide Serverpfade (`src/lib/api/` mit `originGuard.ts`, `index.ts` und Endpunkt-Handlern) erzwingen `Origin`-/`Sec-Fetch-Site: same-origin`-Prüfungen (außer `/api/health` und den Bearer-token-geschützten `/api/sync/*` für den Geräte-Abgleich im eigenen LAN; Hinweis zur Skript-Grenze in [docs/operations/api-limits.md](operations/api-limits.md)), Rate-Limiting (`65` API-, `6` `force: true`-Feed-, `10` KI-, `20` TTS-Anfragen/Min.; strengerer Fallback `30`/`3`/`5`/`10` ohne Pages-Bindings), `404`-JSON für unbekannte `/api/*`-Pfade, SSRF-/Privat-IP-Blockierung, Redirect-Header-Bereinigung und Secret-Redaction in Fehlermeldungen. Express ergänzt DNS-Pinning (`src/lib/api/publicHttp.ts`).

## Umgebungsvariablen

| Variable | Standard | Bedeutung |
| --- | --- | --- |
| `PORT` | `3000` | Port des Express-Servers |
| `NODE_ENV` | nicht gesetzt | `production` liefert `dist/` aus und aktiviert CSP/HSTS |
| `DISABLE_HMR` | nicht gesetzt | `true` deaktiviert Vite-HMR im Entwicklungsmodus |
| `OPENNEWS_ORIGIN` | Anfrage-Host | Erlaubte Origin für `/api/*` hinter einem Reverse-Proxy |
| `OPENNEWS_TRUST_PROXY` | nicht gesetzt | Kommagetrennte Reverse-Proxy-IPs/CIDRs |
| `OPENNEWS_TRUST_XFF` | nicht gesetzt | `1` erlaubt `X-Forwarded-For` als Rate-Limit-Fallback in Cloudflare Pages Functions (nur für lokale Tests/vertraute Proxys; Standard nutzt ausschließlich `CF-Connecting-IP`) |
| `RATE_LIMIT_API`, `RATE_LIMIT_AI`, `RATE_LIMIT_TTS`, `RATE_LIMIT_FEED_FORCE` | optional | Cloudflare-Workers-Rate-Limit-Bindings (siehe `wrangler.toml.example`; ohne Bindings greift ein strengerer In-Memory-Fallback pro Isolate) |
| `OPENNEWS_DIAGNOSTICS` | nicht gesetzt | `1` aktiviert den anonymisierten Diagnose-Empfang unter `/api/diagnostics` |
| `OPENNEWS_OPTOUT_DOMAINS` | nicht gesetzt | Kommagetrennte Verlags-Domains für Volltext-Sperre |
| `OPENNEWS_ARTICLE_MAX_BYTES` | `1048576` (1 MiB) | Maximale HTML-Eingabegröße für den Artikel-Extractor im Express-Server (`65536`–`4194304` Bytes) |
| `OPENNEWS_ARTICLE_PARSE_TIMEOUT_MS` | `3000` (3 s) | Zeitlimit pro Worker-Thread-Parse-Job bei `/api/article/extract` (`200`–`15000` ms) |
| `OPENNEWS_ARTICLE_PARSE_CONCURRENCY` | `2` | Maximale parallele JSDOM-Worker im Express-Server (`1`–`8`) |
| `OPENNEWS_ARTICLE_PARSE_MAX_QUEUE` | `8` | Maximale Warteschlange für ausstehende Parse-Jobs (`0`–`64`; danach HTTP `503` + `Retry-After`) |
| `OPENNEWS_FIREBASE_PROJECT` | nicht gesetzt | Firebase-Projekt-ID für `npm run push:worker` |
| `OPENNEWS_PUSH_STATE` | `./opennews-push-state.json` | Statusdatei des Push-Workers |
| `OPENNEWS_UPLOAD_KEYSTORE`, `OPENNEWS_UPLOAD_ALIAS` | lokal | Pfad und Alias des Upload-Keystores für `npm run android:release` |
| `VITE_SUPPORT_EMAIL` | nicht gesetzt | Optionaler E-Mail-Kontakt für Feedback & Datenschutz (Standard: GitHub-Issues-Link des Projekts) |

## Lokaler Speicher

| Schlüssel | Inhalt |
| --- | --- |
| `opennews_storage_schema` | Aktuelle Schema-Version (`5`) |
| `opennews_preferences` | Einheitliche Schriftgröße, Kompaktmodus, Medien ausblenden, nur frei lesbare Artikel (`hidePaywalled`), automatisches Offline-Nachladen, stummgeschaltete Quellen, Startseite, Aufbewahrung (Standard 14 Tage), Themen, Land/Region, Inhalts-Sprachen & gewünschte Formate |
| `opennews_smart_feeds`, `opennews_bookmark_collections` | Eigene gespeicherte Filter-Ansichten (Smart-Feeds) sowie Lesezeichen-Ordner und Tags |
| `opennews_fulltext_sources` | Explizite Opt-in-Liste der Quellen für Volltext-Extraktion |
| `opennews_sources`, `opennews_profile` | Abonnierte Quellen, eigene Feeds, Reaktionen, Lesezeichen, lokale Themen-/Quellen-/Format-/Regionsgewichte & Öffnungszeitstempel |
| `opennews_ai_config`, `opennews_tts_config` | Konfiguration für KI & TTS; API-Keys im Web in `sessionStorage` (Opt-in `opennews_persist_web_keys`), auf Android verschlüsselt in `SecureSecrets` |
| `opennews_cached_articles`, `opennews_saved_articles`, `opennews_read_articles` | Feed-Cache (max. 420), Offline-Kopien, Leseverlauf |
| `opennews_notifications`, `opennews_feed_health` | Push-Regeln (`15`/`30`/`60` Min., Themenfilter), Feed-Status |
| `opennews_daily_briefing`, `opennews_briefing_dismissed_date` | Tagesbriefing-Einstellungen und Tagesstempel, falls das Inline-Briefing für heute als erledigt markiert wurde |
| `opennews_highlights`, `opennews_reading_queue`, `opennews_reading_progress`, `opennews_audio_positions`, `opennews_audio_speed` | Markierungen, Warteschlange, Lesefortschritt, Podcast-Positionen & Wiedergabegeschwindigkeit |
| `opennews_sync_settings`, `opennews_sync_ledger` | Geräte-Abgleich (Issue #273): nur bei ausdrücklichem Einschalten aktiv (Standard aus). Einstellungen/Gerätenamen/gekopppelte Geräte sowie der lokale Abgleich-Zähler mit Zeitstempeln und Lösch-Markern; **keine** API-Schlüssel. Das Profil-Backup enthält diese Schlüssel nicht |
| IndexedDB `opennews-offline-reader`, `opennews-ai` | Offline-Artikelpakete (bis 120 manuelle / 60 vorgeladene Volltexte) und befristete lokale KI-Ergebnisse (max. 150 Einträge) |

## Profil-Datei & Geräte-Abgleich (Issue #273)

- **Profil-Export/Import (Backup-Schema `3`, bis 5 MB):** Enthält wirklich alles Persönliche: Abos inkl. Abonnement-Stand jeder Quelle (auch abbestellte eigene Quellen), Einstellungen, Reader (Schrift/Zeitungsmodus), Design-Modus, Benachrichtigungen, Tagesbriefing, Android-Auto, Radio-Favoriten & -Abspielzahlen, Lesezeichen mit Ordnern, Gelesen-Verlauf, Reaktionen, Interessen/Gewichte, Highlights, Leseliste, Lesefortschritt, Audio-Positionen & -Tempo, Smart-Feeds, stummgeschaltete/beobachtete Wörter sowie KI-/Vorlese-**Einstellungen ohne API-Schlüssel** (der Schlüssel wird nie exportiert und bleibt beim Import auf dem Zielgerät erhalten). Der Import prüft die Datei vollständig, bevor etwas verändert wird; fremde oder kaputte Dateien werden verständlich abgelehnt. Ältere Sicherungen (v1/v2) bleiben lesbar.
- **Abgleich ohne Cloud – so funktioniert’s:** Standardmäßig **aus**. Nach dem Einschalten bietest du ein Gerät (mit OpenNews-Server, z. B. Heim-PC) per QR-Code als Ziel an; das andere Gerät scannt den Code (oder du fügst ihn ein) und gleicht danach im Hintergrund ab, sobald beide im selben WLAN sind (Start, „online“, sichtbare App, alle 5 Minuten). Es gibt kein Konto und keinen fremden Server: Das Dokument bleibt auf deinem Gerät (nur RAM des Ziel-Geräts) und wird per Token geschützt übertragen. Ohne Server-Gerät (z. B. zwei Handys) geht der Abgleich per Datei (Export/Import im selben Bereich) – du entscheidest, wie die Datei ankommt.
- **Was abgeglichen wird:** Einstellungen (inkl. Reader/Design/Benachrichtigungen/KI- & Vorlese-Einstellungen ohne Schlüssel), Quellen-Abos, Lesezeichen, Gelesen-Status, Likes/Dislikes, Interessen-Gewichte, Radio-Favoriten, Highlights, Smart-Feeds, Lesefortschritt. **Nicht** abgeglichen werden: API-Schlüssel, Feed-/KI-Caches, Diagnose-daten und der lokale Geräte-Zähler selbst.
- **Konflikte & Löschungen:** Die **neuere Änderung gewinnt** (bei Gleichstand entscheidet die Geräte-ID, auf beiden Geräten gleich). Löschungen werden 90 Tage als Marker mitgeführt, damit Gelöschtes nicht wieder auftaucht; danach werden sie aufgeräumt (ein Gerät, das länger offline war, kann eine alte Löschung dann ggf. wiederherstellen). War ein Gerät wochenlang offline, gilt beim nächsten Abgleich pro Eintrag der Zeitstempel – Änderungen nach der Trennung bleiben erhalten. Alle Entscheidungen des letzten Abgleichs zeigt die App im selben Bereich an.
- **Grenzen:** Browser können keine LAN-Geräte „finden“ (kein mDNS) – die einmalige Kopplung per QR-Code merkt sich die Adresse, der Abgleich danach läuft automatisch. Geräte auf reinen HTTPS-Seiten (z. B. Cloudflare Pages) können aus Sicherheitsregeln des Browsers keine HTTP-Adresse im LAN ansprechen; dort bleibt der Datei-Weg. iOS ist weiterhin nicht verfügbar (#278).

## Skripte

| Befehl | Zweck |
| --- | --- |
| `npm run dev` | Entwicklungsserver mit Vite-Middleware (`http://localhost:3000`) |
| `npm run lint` | TypeScript-Prüfung (`tsc --noEmit`) |
| `npm test` | Alle Web-Unit-Tests (`src/lib/*.test.ts`) |
| `npm run test:coverage` | Unit-Tests inklusive Node-Coverage-Auswertung |
| `npm run build` | Produktionsbuild nach `dist/` inklusive PWA |
| `npm run build:pages` | Website + Web-App für Cloudflare Pages in `dist-pages/` |
| `node scripts/check-web-budget.mjs` | Prüft initiales JavaScript-Budget (`<= 210 KiB` gzip) |
| `npm run docs:check` | Prüft README-Länge (< 250 Zeilen), Versionsstand, Changelog, Live-Metriken und alle lokalen Markdown-Links |
| `npm run test:e2e` | Playwright-Browsertests gegen den Produktionsbuild |
| `npm run android:sync` | Baut Web-Bundle und synchronisiert Capacitor + native Android-Dateien |
| `npm run android:release -- <code>` | Baut und signiert Play-Store-`.aab` |

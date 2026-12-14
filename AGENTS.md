# OpenNews

- Node.js 22 und npm verwenden. Abhängigkeiten mit `npm ci` installieren.
- `npm run dev` startet die Web-App mit ihrem Express-Server (`server.ts`).
- Vor einem PR `npm run verify` (`lint`, `test`, `test:components`, `build`, `check-web-budget.mjs`, `build:pages`, `docs:check`) sowie `git diff --check` ausführen; für Performance & Browser zusätzlich `node scripts/perf-audit.mjs --enforce` und `npm run test:e2e`.
- Die Produktwebsite liegt in `apps/website/` (`src/sections/` für Landing-Page-Sektionen, `src/content/` für Metadaten, Site-Config & FAQ). Änderungen dort mit `npm --prefix apps/website run verify` prüfen.
- Nutzerprofile und persönliche Einstellungen bleiben lokal. Änderungen an der Datenübertragung auch in der `README.md` und in `docs/legal/datenschutz.md` beschreiben.
- Zugangsdaten und von Capacitor erzeugte Android-Dateien (`android/`, `dist/`, `dist-pages/`) gehören außerhalb von Git.
- Android-Release-Signierung:
  - `JAVA_HOME="$HOME/.local/share/jdks/temurin-21"` und `ANDROID_HOME="$HOME/Android/sdk"` verwenden.
  - Upload-Keystore und Passwort liegen lokal bzw. im System-Schlüsselspeicher außerhalb von Git und werden ohne Ausgabe an `npm run android:release -- <versionCode>` übergeben.

## Architektur-Überblick (Agent-Navigation)

- **Shell & Einstieg:** [`src/main.tsx`](src/main.tsx), [`src/App.tsx`](src/App.tsx) (dünne Shell mit `I18nProvider` + Hook-Komposition).
- **App-Zustand & Effekte (`src/hooks/`):** Fokusierte Hooks (`useFeedEngine`, `useAudioSession`, `useAudioPlayback`, `useSpeechEngine`, `useDeviceSync`, `usePersonalizationState`, `useUserCollections`, `useOfflinePack`, `useNativeBridges`, `useThemeAndMotion`, `useAppNavigation`, `useBackupRestore`, `useGlobalShortcuts`, `usePreferences`, `useSources`, `useAIConfig`, `useReaderSettings`, `useNotifications`, `useArticleStorage`, `useLocalStorage`, `usePWAInstall`, `useShareFeedback`, `useDismissible`).
- **UI nach Features (`src/components/`):** `home/`, `reader/`, `media/`, `discover/`, `saved/`, `sources/`, `settings/`, `onboarding/`, `shell/`, `ui/` (wiederverwendbare Primitives wie `ToggleSwitch`, `SearchInput`, `StarterPackCard`, `BookmarkOrganizer`, `OtherCountriesDisclosure`), Komponententests in `src/components/__tests__/`.
- **Styles (`src/index.css` → `src/styles/`):** Tailwind v4 + 10 geordnete Partials (`tokens.css`, `base.css`, `shell.css`, `controls.css`, `cards.css`, `reader.css`, `media.css`, `overlays.css`, `motion.css`, `accessibility.css` zuletzt).
- **Typen (`src/types/`):** `news.ts` (Re-Export-Fassade), `feed.ts`, `personalization.ts`, `ai.ts`.
- **Fachlogik nach Domänen (`src/lib/`):** `ai/`, `api/` (Server-/Pages-Endpunkte & HTTP-Schutz), `audio/`, `feeds/`, `i18n/`, `platform/`, `reader/`, `search/`, `storage/`, `ui/`.
- **Server-/Client-Grenzen:** Node-only (`server.ts`, `src/lib/api/publicHttp.ts`, `src/lib/reader/articleExtractPool.ts`) darf nicht ins Browser-Bundle gelangen; Cloudflare Pages nutzt `functions/api/[[path]].ts` → `src/lib/api/pagesApi.ts` und geteilte Handler unter `src/lib/api/`.
- **Natives Android (`native/android/`):** Java-Plugins, Homescreen-Widget (`WidgetRefreshService`), Push-Monitor und Android Auto (`AutoAudioStore`, `OpenNewsAutoMediaService`, `AutoAudioCatalog`); Synchronisation via `native/android/sync-plugins.sh` (`npm run android:sync`).

## Wichtige CI-Stolpersteine (Tripwires)

- **Web-Bundle-Budget:** Initiales JavaScript darf `210 KiB` gzip nicht überschreiten (`node scripts/check-web-budget.mjs`); `Preferences.tsx` und Sprachdateien lazy halten.
- **Radio-Katalog-Sync:** Änderungen in `src/lib/audio/radioCatalog.ts` über `scripts/sync-android-radio-catalog.mjs` abgleichen (`--check` muss grün sein, 4-Leerzeichen-Einrückung bei `RADIO_STATIONS` in `AutoAudioCatalog.java` erhalten).
- **LAN-Sync (Issue #273):** Lokalen RFC1918-HTTP-Sync und bestehende `data-testid`-Selektoren bei UI-/Server-Änderungen bewahren.

## Dokumentation aktuell halten

- Die `README.md` (unter 250 Zeilen!) wird bei **jeder** Änderung im selben Pull Request geprüft und aktualisiert (`npm run docs:check`).
- Alle vorhandenen Dokumente (`docs/**/*.md`, `AGENTS.md`, `CONTRIBUTING.md`, `DESIGN.md`, `PRODUCT.md`, `SECURITY.md`) werden kontinuierlich gepflegt, nicht nur bei großen Umbauten.
- Befehle, Pfade, API-Routen, Umgebungsvariablen sowie Quellen- und Testanzahl vor dem PR gegen den Code prüfen. Veraltete Angaben korrigieren oder entfernen.
- Neue Funktionen, Konfiguration und Datenübertragung sofort dokumentieren.
- Passt ein Dokument nicht mehr zur App, gilt das als Fehler und blockiert den PR.

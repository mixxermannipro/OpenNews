# OpenNews

Lies zuerst nur den passenden Eintrag im [Repo-Wegweiser](docs/README.md). Suche gezielt mit `git ls-files` oder `rg`; öffne danach die betroffene Implementierung und ihren Test. Halte den PR klein und trenne Änderungen von Aufräumarbeiten. Commits mit `git commit -s` signieren ([DCO](CONTRIBUTING.md#lizenz-und-beiträge)).

## Start und schnellster passender Check

Node.js 22 und npm verwenden. Im Repo-Root einmal `npm ci` ausführen (auch für den Docs-Check). `npm run dev` startet Web-App und Express (`server.ts`). Alle Befehle hier starten im Repo-Root.

| Änderung | Gezielter Check (Beispiel) |
| --- | --- |
| Fachlogik oder Hook | `node --import tsx --test src/lib/feeds/rssParser.test.ts` |
| React-Komponente | `npm run test:components -- src/components/__tests__/HomeView.test.tsx` |
| Produktwebsite | `npm --prefix apps/website ci`, dann `npm --prefix apps/website run build && npm --prefix apps/website test` |
| Doku | `npm run docs:check` |

Die Beispiele auf den betroffenen Test zuschneiden. Bei der Website den Build vor den Tests ausführen, weil ein Test die generierten Seiten liest.

## Vor dem PR

- `git diff --check`; README bei jedem PR prüfen (<250 Zeilen) und nötige Doku-Updates mitliefern. `npm run docs:check` prüft Links und Metriken.
- Web-App: `npm run verify`; für Performance und Browser zusätzlich `node scripts/perf-audit.mjs --enforce` und `npm run test:e2e`. Website: `npm --prefix apps/website run verify`. Für Browser-Checks nach der Installation `npx playwright install chromium`.
- Android: die [Android-Anleitung](docs/platform/android-release.md) nutzen. Release-Signierung ausschließlich lokal mit JDK 21, Android SDK und lokalem Keystore; Geheimnisse nie ausgeben. `android/`, `dist/` und `dist-pages/` bleiben außerhalb von Git.
- Im PR nennen, was lief und was nicht. Ein gezielter Test ersetzt keine Pflichtprüfung.

## Regeln, die leicht übersehen werden

- Profile und Einstellungen bleiben lokal; Änderungen am Datenfluss in [README](README.md) und [Datenschutz](docs/legal/datenschutz.md) dokumentieren. Keine Node-only-Module im Browser-Bundle.
- Initiales JS: höchstens `210 KiB` gzip. `Preferences.tsx` und Sprachdateien lazy halten.
- Änderungen an [radioCatalog.ts](src/lib/audio/radioCatalog.ts) per `npm run radio:sync-android` abgleichen (`npm run radio:sync-android -- --check`); vier Leerzeichen Einrückung bei `RADIO_STATIONS` in `AutoAudioCatalog.java` erhalten.
- Lokalen RFC1918-HTTP-Sync und bestehende `data-testid`-Selektoren bewahren.

# OpenNews-Website

Statische Produktwebsite für die OpenNews-App unter `apps/website/` im [OpenNews-Repository](../../README.md). Alle Produktzahlen, Sprachen, Radiostationen, Versionen und Release-Notizen werden beim Build direkt aus den Repository-Quellen abgeleitet ([`src/content/productData.ts`](src/content/productData.ts)).

## Lokal ansehen

Mit Node.js 22 (mindestens 22.12) und npm:

```sh
npm --prefix apps/website ci
npm --prefix apps/website run dev
```

Die Vorschau läuft unter [localhost:4321](http://localhost:4321). Der Produktionsbuild (`npm --prefix apps/website run build`) erzeugt statisches HTML für die deutsche Startseite (`/`), die englische Produktseite (`/en/`), Funktionen (`/features/`, `/en/features/`), Privatsphäre (`/privatsphaere/`), FAQ (`/faq/`), Changelog (`/changelog/`), Kontakt (`/kontakt/`), Datenschutz (`/datenschutz/`), Impressum (`/impressum/`) und die Fehlerseite (`/404.html`) sowie `_redirects` (`/privacy`, `/imprint`, `/contact`). Der Live-Build erzeugt zudem `sitemap.xml` für alle zehn indexierbaren Seiten (ohne `/app/`, das per `_headers` `noindex` erhält), `robots.txt` und den Atom-Feed `changelog.xml`.

Dynamische Fakten stammen zur Build-Zeit automatisch aus:
- [`version.properties`](../../version.properties) (`versionName`, `versionCode`) und [`package.json`](../../package.json) (`license`)
- [`CHANGELOG.md`](../../CHANGELOG.md) (Release-Notizen für `/`, `/changelog/` und `/changelog.xml`)
- [`src/lib/feeds/catalog.ts`](../../src/lib/feeds/catalog.ts) (Feeds, Sprachen, Starterpakete) und [`src/lib/audio/radioCatalog.ts`](../../src/lib/audio/radioCatalog.ts) (Radiosender)
- [`src/lib/reader/offlinePack.ts`](../../src/lib/reader/offlinePack.ts) (Standardgröße des Offline-Pakets)

```sh
npx playwright install chromium
npm --prefix apps/website run verify
```

`verify` prüft Typen, Build, automatische Quellen-Ableitung (inkl. Neubau-Nachweis auf geänderten Quelldaten), Meta-Grenzen, statische HTML-Ausgabe und Interaktionen in Chromium (mit/ohne JS sowie reduzierter Bewegung).

## Cloudflare Pages

Mit `npm run build:pages` im Repository-Stamm entsteht das gemeinsame `dist-pages/`-Paket aus der Produktwebsite (`/`), der Web-App (`/app/`), `/api/*` (`functions/api/[[path]].ts`), `/version.json`, `/app/version.json`, `_headers` und `_redirects`.

Damit normale Releases und Website-Änderungen die Live-Seite automatisch aktualisieren, müssen in Cloudflare Pages Git-Integration die Build-Watch-Pfade auch `apps/website/**`, `scripts/**`, `version.properties` und `CHANGELOG.md` abdecken (und `apps/**` nicht ausgeschlossen sein).

[Cloudflare-Anleitung für Git-Integration](https://developers.cloudflare.com/pages/get-started/git-integration/) · [Build-Einstellungen](https://developers.cloudflare.com/pages/configuration/build-configuration/)

## Hinweise zu Assets & Rechtstexten

- **Bilder & Illustrationen:** Redaktionelle Illustrationen unter `public/art/` sowie geprüfte Produktansichten mit Beispieldaten unter `public/screenshots/` liegen lokal und optimiert als WebP im Repository; zur Laufzeit wird keine Bild-KI aufgerufen.
- **Rechtstexte:** Rechtliche Angaben auf `/impressum/`, `/datenschutz/` und `/kontakt/` werden aus den bestätigten `VITE_*`-Umgebungsvariablen (siehe [.env.example](.env.example)) gerendert; bis zur Live-Freigabe bleiben Preview-Builds mit `noindex, nofollow` gekennzeichnet.
- **Google Play & iOS:** `VITE_PLAY_STORE_URL` erst setzen, wenn `io.opennews.app` öffentlich gelistet ist; bis dahin zeigt die Website ehrlich den geschlossenen Play-Test. iOS läuft als PWA (`/app/`).

## Lizenz

Eigener Code und eigene Inhalte stehen unter **AGPL-3.0-or-later** ([LICENSE](../../LICENSE), [LICENSES/AGPL-3.0-or-later.txt](../../LICENSES/AGPL-3.0-or-later.txt)). Name und Logo sind nicht mitlizenziert ([TRADEMARKS.md](../../TRADEMARKS.md)). Schriften (`public/fonts/`) stehen unter `OFL-1.1`.

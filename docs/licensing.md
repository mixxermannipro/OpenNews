# Lizenzierung von OpenNews

Diese Seite fasst zusammen, unter welchen Bedingungen der OpenNews-Code
steht, was ausgenommen ist und wie die Angaben im Repository konsistent
gehalten werden. Sie ist eine Projektbeschreibung, **keine Rechtsberatung**.

## Kanonischer Wortlaut

Überall, wo die Projektlizenz genannt wird, gilt derselbe Wortlaut:

- Deutsch: „Open Source (AGPL-3.0-or-later)“
- Englisch: „Open source (AGPL-3.0-or-later)“
- Übrige Sprachen: analog zu den vorhandenen i18n-Strings
  `settingsAboutLicense` in `src/lib/i18n/locales/`.

Der maschinenlesbare Bezeichner lautet überall gleich:
`AGPL-3.0-or-later` (SPDX). Dazu gehören `package.json`,
`apps/website/package.json`, die Standard-Zuordnung in `REUSE.toml`, der
`LICENSE`-Text, alle `settingsAboutLicense`-Strings und die Website-Konstante
in `apps/website/src/content/productData.ts`. Ein Bare „AGPL-3.0“ ohne
„-or-later“ ist eine Abweichung.

`npm run license:check` (`scripts/check-license-consistency.mjs`) prüft
diese Stellen und schlägt bei Abweichungen fehl. Der Check läuft in der
Web-CI.

## Warum AGPL-3.0-or-later?

OpenNews hat neben der App eine Serverkomponente (Express-Server
`server.ts` und die Cloudflare-Pages-Funktionen unter `functions/api/`).
Die AGPL-3.0-or-later stellt sicher, dass auch jemand, der OpenNews über
ein Netz betreibt oder verändert anbietet, den entsprechenden Quellcode
für die Nutzer dieses Dienstes bereitstellt (§ 13 der Lizenz, „Remote
Network Interaction“). Genau deshalb führt die App unter
**Einstellungen → Über** und die Website im Kopfbereich einen Link zum
Quellcode. Die dauerhafte Entscheidung für `AGPL-3.0-or-later` steht in
[`LICENSE`](../LICENSE); diese Seite ändert daran nichts.

## Historischer Zeitraum unter Apache-2.0

Bis Commit `d6cd0de2ab7fe5c97678fc9a04e62d2ee5dcd839` war der Code unter
der Apache License 2.0 verfügbar und bleibt es in dieser Historie. Der
Apache-Lizenztext bleibt deshalb wortgleich in
[`LICENSES/Apache-2.0.txt`](../LICENSES/Apache-2.0.txt) liegen und wird in
[CONTRIBUTING.md](../CONTRIBUTING.md) und im [CHANGELOG](../CHANGELOG.md)
als Historie erwähnt. Keine aktuelle Datei steht mehr unter Apache-2.0.

Daraus folgt eine dokumentierte REUSE-Ausnahme: `reuse lint` meldet
`Apache-2.0` als ungenutzt, weil keine aktuelle Datei diese Lizenz trägt.
`scripts/check-reuse.mjs` erlaubt genau diese eine, hier dokumentierte
Ausnahme und schlägt bei jedem anderen REUSE-Befund fehl. Alle übrigen
Befunde (fehlende oder ungültige Zuordnungen) sind behoben.

## Was nicht mitlizenziert ist: Marke

Name und Logo von OpenNews sind **nicht** mitlizenziert. Maßgeblich ist
[TRADEMARKS.md](../TRADEMARKS.md); die REUSE-Zuordnung dafür ist
`LicenseRef-OpenNewsTrademarks`
([`LICENSES/LicenseRef-OpenNewsTrademarks.txt`](../LICENSES/LicenseRef-OpenNewsTrademarks.txt)).
Wer einen Fork veröffentlicht, verwendet einen eigenen Namen und ein
eigenes Logo.

## Drittlizenzen

Alle Produktions-Pakete aus `package-lock.json` und
`apps/website/package-lock.json` stehen unter permissiven,
AGPL-kompatiblen Lizenzen (MIT, Apache-2.0, ISC, BSD-2-Clause,
BSD-3-Clause, 0BSD, BlueOak-1.0.0). Es gibt kein Produktions-Paket mit
`UNLICENSED`, unbekannter oder nicht kompatibler Lizenz. Ein externer
Scanner (`license-checker-rseidelsohn --production`) meldet nur das
OpenNews-Projekt selbst als „UNLICENSED“ – das ist der Scanner-Fehlalarm
für das Root-Paket; `package.json` trägt `AGPL-3.0-or-later`.

Die maßgebliche Liste erzeugt reproduzierbar
`npm run notices:generate` aus den beiden Lockfiles; `npm run
notices:check` prüft in CI, ob [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md)
noch passt und ob jedes Paket AGPL-kompatibel ist. Die Datei ist in der
[README](../README.md) und in der App (**Einstellungen → Über**) verlinkt.

Ausgenommen bzw. gesondert zugeordnet sind:

- **Schriften:** Schibsted Grotesk und Source Serif 4 unter OFL-1.1
  (Texte in `apps/website/public/fonts/`, Zuordnung in `REUSE.toml`).
- **Sender- und Verlagslogos, Screenshots, Store- und Demo-Grafiken:** Sie
  gehören den jeweiligen Rechteinhabern
  (`LicenseRef-ThirdPartyContent`, siehe `docs/legal/quellen-rechte.md` für
  das Takedown-Verfahren).
- **Marke und App-Icons:** siehe oben.

### Dokumentiertes Risiko: native Android-SDKs

Der Android-Build bindet über Gradle (siehe
`native/android/sync-plugins.sh`) zusätzlich ein: AndroidX Media3 und
Guava (beide Apache-2.0, AGPL-kompatibel) sowie Google ML Kit (Übersetzung,
Zusammenfassung) und Firebase Messaging. Die letzten beiden stehen unter
den Google-Geschäftsbedingungen und sind keine Open-Source-Lizenzen. Sie
werden nur als Binär-Abhängigkeit genutzt; Firebase ist ohne
Projektkonfiguration und mit deaktivierter Auto-Initialisierung und
Datensammlung eingebunden (Details in
[platform/android-release.md](platform/android-release.md)). Weil ein
Ersatz nicht trivial ist (die Funktionen Übersetzung/Push hängen daran),
wird das als Risiko dokumentiert statt entfernt: Vor jeder Weitergabe,
die über den Betrieb der eigenen App hinausgeht, muss die Vereinbarkeit
mit den Google-Bedingungen gesondert geprüft werden. Es wird keine
AGPL-Kompatibilität dieser SDKs behauptet.

## REUSE-Konformität

`REUSE.toml` ordnet alle Dateien zu: Standard `AGPL-3.0-or-later`, Marke
`LicenseRef-OpenNewsTrademarks`, Drittinhalte
`LicenseRef-ThirdPartyContent`, Schriften `OFL-1.1`. Lokal:

```sh
python3 -m pip install reuse   # einmalig
reuse lint                     # meldet die Apache-Ausnahme (s. o.)
npm run reuse:check            # grün, mit dokumentierter Ausnahme
```

Der Check läuft in der Web-CI (`.github/workflows/web-ci.yml`).

## Geprüfte Stellen ohne eigenes Lizenzfeld

Bei der Bestandsaufnahme wurden außerdem geprüft: das PWA-Manifest
(`vite.config.ts`, vom Generator erzeugt – der Web-App-Manifest-Standard
hat kein Lizenzfeld, die Lizenz steht stattdessen in der App unter
**Einstellungen → Über**), die Android-Ressourcen (keine eigenen
Lizenz-Strings; die native App zeigt denselben Über-Bereich wie die
Web-App), die Datenschutzerklärung (keine Lizenzangabe, nur
Datenverarbeitung), `SECURITY.md` (Meldeweg, keine Lizenz) sowie
Fastlane-/Store-Metadaten (es gibt kein Fastlane-Verzeichnis im Repo; die
Store-Texte liegen in `docs/store/play-store-listing.md`).

## Beiträge: DCO statt CLA

Für Beiträge gilt das **Developer Certificate of Origin (DCO)** in
Version 1.1 – kein CLA. Wer einen Beitrag einreicht, bestätigt mit dem
Sign-off (`git commit -s`, Trailer `Signed-off-by: Name <email>`), den
Beitrag unter der Projektlizenz (`AGPL-3.0-or-later`) einreichen zu
dürfen. Das Pull-Request-Template
([`.github/pull_request_template.md`](../.github/pull_request_template.md))
enthält dazu eine Checkbox, und der Workflow
`.github/workflows/dco-check.yml` markiert Commits in Pull Requests ohne
`Signed-off-by` (Bots und der Repository-Inhaber sind ausgenommen).
Details stehen in [CONTRIBUTING.md](../CONTRIBUTING.md).

# OpenNews

- Node.js 22 und npm verwenden. Abhängigkeiten mit `npm ci` installieren.
- `npm run dev` startet die Web-App mit ihrem Express-Server.
- Vor einem PR `npm run lint`, `npm test`, `npm run build` und `git diff --check` ausführen.
- Die Produktwebsite liegt in `apps/website/`. Änderungen dort mit `npm run verify` aus diesem Ordner prüfen.
- Die Web-Oberfläche der App liegt in `src/`. Native Android-Erweiterungen liegen in `native/android/` und werden beim Sync kopiert.
- Nutzerprofile und persönliche Einstellungen bleiben lokal. Änderungen an der Datenübertragung auch in der README und in `docs/legal/datenschutz.md` beschreiben.
- Zugangsdaten und von Capacitor erzeugte Android-Dateien gehören außerhalb von Git.
- Android-Release-Signierung:
  - `JAVA_HOME="$HOME/.local/share/jdks/temurin-21"` und `ANDROID_HOME="$HOME/Android/sdk"` verwenden.
  - Upload-Keystore und Passwort liegen lokal bzw. im System-Schlüsselspeicher außerhalb von Git und werden ohne Ausgabe an `npm run android:release -- <versionCode>` übergeben.

## Dokumentation aktuell halten

- Die `README.md` wird bei **jeder** Änderung im selben Pull Request geprüft und aktualisiert.
- Alle vorhandenen Dokumente (`docs/**/*.md`, `AGENTS.md`, `CONTRIBUTING.md`, `DESIGN.md`, `PRODUCT.md`, `SECURITY.md`) werden kontinuierlich gepflegt, nicht nur bei großen Umbauten.
- Befehle, Pfade, API-Routen, Umgebungsvariablen sowie Quellen- und Testanzahl vor dem PR gegen den Code prüfen. Veraltete Angaben korrigieren oder entfernen.
- Neue Funktionen, Konfiguration und Datenübertragung sofort dokumentieren.
- Passt ein Dokument nicht mehr zur App, gilt das als Fehler und blockiert den PR.

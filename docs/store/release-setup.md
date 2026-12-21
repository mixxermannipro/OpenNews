# Google Play Release-Pipeline – Einrichtung

Mit dem Workflow `.github/workflows/play-store-release.yml` lässt sich ein neues signiertes Android App Bundle (`.aab`) direkt über GitHub Actions bauen und vollautomatisch im Google Play Store veröffentlichen. Nach erfolgreichem Play-Upload legt der Workflow zusätzlich einen GitHub-Release mit dem Tag `v<versionName>` und dem `.aab` als Anhang an.

## 1. Benötigte GitHub Repository Secrets

Hinterlege im OpenNews-Repository (**Settings → Secrets and variables → Actions → New repository secret**) genau diese **5 Secrets**:

| Secret-Name | Inhalt & Format |
|---|---|
| `SIGNING_KEYSTORE_BASE64` | Base64-codierte Upload-Keystore-Datei (`.jks`, `.keystore` oder `.p12`), einzeilig ohne Zeilenumbrüche. |
| `SIGNING_KEY_ALIAS` | Alias des Upload-Schlüssels im Keystore (z. B. `opennews-upload`). |
| `SIGNING_STORE_PASSWORD` | Passwort des Keystores. |
| `SIGNING_KEY_PASSWORD` | Passwort des konkreten Schlüssels (oft identisch mit `SIGNING_STORE_PASSWORD`). |
| `PLAY_SERVICE_ACCOUNT_JSON` | Vollständiger Inhalt der Google-Play-Service-Account-JSON-Datei. |

### Keystore in Base64 umwandeln (Linux / macOS)

```bash
base64 -w 0 /pfad/zum/upload-keystore.p12
```

Den ausgegebenen Text komplett in `SIGNING_KEYSTORE_BASE64` einfügen. Auf macOS ohne `-w 0` stattdessen `base64 -i /pfad/zum/upload-keystore.p12 | tr -d '\n'`.

> **Wichtig:** Prüfe vorher, dass der `versionCode` in `version.properties` nicht kleiner ist als der höchste jemals in der Google Play Console hochgeladene `versionCode`.

## 2. Google Play Service Account anlegen

1. Öffne die **Google Play Console** → **Einrichtung (Setup)** → **API-Zugriff (API access)** (bzw. verknüpfe ein Google-Cloud-Projekt).
2. Erstelle in der Google Cloud Console einen **Service Account** (Dienstkonto) und lade einen **JSON-Schlüssel** herunter.
3. Gewähre diesem Dienstkonto in der Google Play Console unter **Nutzer und Berechtigungen (Users and permissions)** mindestens die Rechte für:
   - App-Informationen ansehen
   - Releases in Produktions- und Test-Tracks verwalten (`Releases to production, exclude devices, and use Play App Signing` / `Release apps to testing tracks`).
4. Kopiere den gesamten Inhalt der heruntergeladenen JSON-Datei in das GitHub Secret `PLAY_SERVICE_ACCOUNT_JSON`.

> **Hinweis zum ersten Release einer neuen App:** Google Play verlangt bei einer brandneuen App oft, dass das allererste `.aab` einmalig manuell in der Play Console hochgeladen wird, um den Paketnamen (`applicationId`) zu registrieren. Danach laufen alle weiteren Releases vollautomatisch über diese Pipeline.

## 3. Lokale Open-Source-Builds

`./gradlew assembleDebug` und `./gradlew bundleRelease` bauen auch ohne Release-Signierung. Für ein signiertes Upload-Bundle über `npm run android:release -- <versionCode>` vorher den Keystore außerhalb des Repositories und den Alias setzen:

```bash
export OPENNEWS_UPLOAD_KEYSTORE="$HOME/.local/share/opennews-signing/upload.p12"
export OPENNEWS_UPLOAD_ALIAS=opennews-upload
npm run android:release -- 11
```

Das Passwort wird beim Lauf verdeckt abgefragt und nicht in einer Datei gespeichert. Details zur Prüfung und zum Upload stehen in der [Android-Release-Anleitung](../platform/android-release.md).

## 4. Store-Texte (Listing) synchronisieren

Die deutschen und englischen Store-Texte pflegst du in
[`play-store-listing.md`](play-store-listing.md). Der Workflow
**Play Store Listing** (`.github/workflows/play-store-listing.yml`, nur
manuell per `workflow_dispatch` mit Modus `dry-run`, `check` oder `sync`)
überträgt sie über die Play Developer API in die Play Console – nur
Sprachen, die sich geändert haben, werden aktualisiert, dann wird der
Edit committet. Authentifizierung über das vorhandene Secret
`PLAY_SERVICE_ACCOUNT_JSON` (Wert wird nie ausgegeben); Voraussetzung:
Das Dienstkonto braucht zusätzlich das Recht, App-Informationen zu ändern
(Store-Eintrag-Text). Lokal prüfbar ohne API-Zugriff:
`node scripts/sync-play-listing.mjs --dry-run`.

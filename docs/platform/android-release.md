# Android für Google Play vorbereiten

Der Katalogname lautet **OpenNews**. Das Android-Paket heißt `io.opennews.app`. Die deutschen und englischen Beschreibungen stehen im [Store-Entwurf](../store/play-store-listing.md).

> **Cloud-Release über GitHub Actions:** Für automatische Releases in Google Play ohne lokales Signing steht der Workflow [`.github/workflows/play-store-release.yml`](../../.github/workflows/play-store-release.yml) inklusive `version.properties` zur Verfügung. Alle benötigten Secrets sind in [release-setup.md](../store/release-setup.md) beschrieben.

## Signiertes Android App Bundle erzeugen

Voraussetzungen unter Linux sind Node.js 22, ein vollständiges JDK 21,
Android SDK und Build Tools für API 36, ImageMagick und `flock`.
Mit `npm ci` und den Prüfungen aus der README beginnen. `JAVA_HOME` und
`ANDROID_HOME` müssen auf das JDK bzw. Android SDK zeigen.

Den vorhandenen dauerhaften Upload-Schlüssel für weitere Pakete verwenden.
Nur bei einer neuen Einrichtung einen Upload-Schlüssel erzeugen. Das
Passwort am Terminal eingeben. Schlüsseldatei und Wiederherstellungskopie
außerhalb des Projekts schützen. Das Passwort im Passwortmanager ablegen.
Google Play verwaltet später den Schlüssel, mit dem es die installierbaren
Pakete signiert. Der lokale Upload-Schlüssel dient zur Anmeldung des Pakets.

```sh
umask 077
mkdir -p "$HOME/.local/share/opennews-signing"
export OPENNEWS_UPLOAD_KEYSTORE="$HOME/.local/share/opennews-signing/upload.p12"
export OPENNEWS_UPLOAD_ALIAS=opennews-upload
keytool -genkeypair -storetype PKCS12 -keystore "$OPENNEWS_UPLOAD_KEYSTORE" \
  -alias "$OPENNEWS_UPLOAD_ALIAS" -keyalg RSA -keysize 2048 -validity 10000
```

Für jedes Paket von einem sauberen Checkout aus arbeiten. Für den ersten
Play-Upload kann der Versionscode 1 verwendet werden, sofern er in Play
Console frei ist. Für weitere Uploads eine Zahl über dem höchsten bereits
verwendeten Code wählen. `versionName` und `versionCode` stammen zentral aus `version.properties` (synchron mit `package.json`, `apps/website/package.json` und `/version.json`, siehe [web-deployment.md](../operations/web-deployment.md)).

```sh
npm run android:release -- 1
```

Der Befehl erzeugt und synchronisiert das Android-Projekt, baut das
Release-Bundle, fragt das Passwort verdeckt ab und prüft die Signatur mit
`jarsigner -verify -strict` gegen das gewählte Upload-Zertifikat. Er legt das
geprüfte Paket unter `build/android-release/OpenNews-1.aab` ab und gibt den
SHA-256-Zertifikatfingerabdruck aus. Einen bereits vorhandenen Versionscode
überschreibt er am Ausgabeort nicht. Im PR prüft GitHub denselben Weg mit einem
Einmalschlüssel. Das Paket aus dieser Prüfung bleibt auf dem Runner.

Android-Builds entstehen ohne `android/app/google-services.json`. Das Paket bindet zwar `firebase-messaging:26.0.1` sowie Google ML Kit (`translate`, `genai-summarization`) ein, setzt in `native/android/push-manifest.xml` aber sämtliche Opt-out-Metadaten (`firebase_messaging_auto_init_enabled=false`, `firebase_data_collection_default_enabled=false`, `firebase_analytics_collection_enabled=false`, `firebase_analytics_collection_deactivated=true`, `google_analytics_adid_collection_enabled=false`, `google_analytics_ssaid_collection_enabled=false`), sodass Benachrichtigungsprüfungen lokal über `JobScheduler` (`mode: "local"`) laufen. Android-Cloud-Backups bleiben deaktiviert; für manuelle Sicherungen dient der In-App-Export. Vor dem finalen Datensicherheitsformular das Update- und Netzwerkverhalten des konkreten Release-Stands prüfen.

## Freigabe protokollieren

Für jedes Paket den Commit, `versionName`, `versionCode`, die Ziel-API und den Fingerabdruck des Upload-Zertifikats im Freigabeprotokoll festhalten. Das AAB (Android-App-Paket für Google Play) lokal erzeugen. Bei einer Neuinstallation aus dem internen Testkanal und bei einem Update von dessen voriger Version prüfen, dass die App gestartet werden kann und Abos, Verlauf und Einstellungen erhalten bleiben.

- [ ] Versionscode gegen den höchsten bereits hochgeladenen Code in Play Console geprüft.
- [ ] Signiertes Paket geprüft und Fingerabdruck mit dem Upload-Zertifikat in Play Console abgeglichen.
- [ ] Betreiber, Datenschutzkontakt und öffentliche HTTPS-Datenschutzseite eingetragen und im Release-Build erreichbar.
- [ ] Store-Texte, aktuelle Screenshots und Pflichtangaben hinterlegt.
- [ ] Installation und Update aus dem internen Testkanal geprüft.

Der lokale Debug-Build und das CI-Testpaket haben unterschiedliche Signaturen. Bei einem Update muss die Signatur der installierten App passen. Für die Abnahme im Play-Testkanal dieselbe App-Signatur wie bei späteren Store-Updates verwenden.

## Artefakt-Identität vor jeder Veröffentlichung prüfen

Web- und Android-Releases dürfen unterschiedlich schnell sein, aber ein Artefakt darf nie unter falschem Tag oder Versionscode landen. Deshalb wird das gebaute Bundle vor jeder Veröffentlichung geprüft (`scripts/verify-android-artifact.mjs`):

- `build-release.sh` verweigert einen `versionCode`-Override, der von `version.properties` abweicht, und Builds aus einem ungeputzten (dirty) Tree; nach dem Signieren prüft es das Artefakt und schreibt eine Provenance-Datei (`OpenNews-<code>.aab.sha256` + `.provenance.json` mit Commit, Version und SHA-256 daneben).
- Der Play-Workflow bumpt alle Versionsträger in einem Commit (`version.properties`, `package.json`, `apps/website/package.json`, TS-Fallbacks), **baut zuerst, verifiziert dann** (Dateiname/`version.json` im Bundle: Versionsname, Versionscode, Commit) und veröffentlicht erst danach. `release-version.gradle` bricht den Build ab, wenn `package.json` und `version.properties` auseinanderlaufen.
- **Bump-PR-Fallback:** Direkte Pushes auf `main` sind per Repository-Regeln blockiert. Erzeugt der Workflow den Bump als PR, löst dieser Token-PR keine CI aus (GitHub unterdrückt Token-getriggerte Workflows), sodass der geforderte Check nie meldet. Der Workflow aktiviert dann Auto-Merge und pollt; landet der PR nicht, bricht er mit Hinweis ab. Manueller Ablauf: Bump-PR als Admin mergen, danach den Workflow mit `version_bump=none` erneut starten — damit wird die bereits committete Version unverändert gebaut (kein zweiter Code-Sprung).
- Der native Manifest-Wert (Name/Code) stammt aus derselben `version.properties` und ist damit konstruktionsbedingt identisch; die abschließende Manifest-Sichtprüfung mit `bundletool` (unten) bleibt ein manueller Schritt.
- Nicht-veröffentlichender Proof: Der PR-Workflow `android-test-apk.yml` baut mit Wegwerf-Schlüssel den echten Versionscode aus `version.properties` und durchläuft dieselbe Verifikation, ohne etwas zu veröffentlichen. Lokal geht das ebenso mit einem temporären Schlüssel außerhalb des Repos.

```sh
node scripts/verify-android-artifact.mjs --file build/android-release/OpenNews-<code>.aab
```

## Ziel-API und 16-KB-Seitengröße prüfen

Verwende für die Abnahme das signierte App Bundle aus dem Freigabeprotokoll. Prüfe seine Einstellungen und das zusammengeführte Manifest mit Androids `bundletool`.

```sh
bundletool dump config --bundle=opennews-release.aab
bundletool dump manifest --bundle=opennews-release.aab --module=base
```

In der Konfiguration muss `PAGE_ALIGNMENT_16K` stehen. Das Manifest muss die Ziel-API 36 und die für diesen Build erwarteten Berechtigungen ausweisen. Prüfe in den für Play erzeugten APKs zusätzlich den ZIP-Container und die `LOAD`-Segmente der eingebetteten 64-Bit-Bibliotheken. `zipalign` wird auf die APK angewendet. Die Segment-Ausrichtung zeigt die letzte Spalte der `LOAD`-Zeilen an. Sie muss mindestens `0x4000` sein.

```sh
zipalign -c -P 16 4 opennews-universal.apk
readelf -lW libtranslate_jni.so
```

Starte anschließend ein Android-Gerät oder einen Emulator mit 16-KB-Seiten. `adb shell getconf PAGE_SIZE` muss `16384` melden. Teste Installation, Startseite, Leser und die lokale Übersetzung. Lies nach dem Upload den Vorabtestbericht in Play Console und notiere offene Befunde im Freigabeprotokoll. [Android-Anleitung zur 16-KB-Prüfung](https://developer.android.com/guide/practices/page-sizes)

### Prüfung vom 15. November 2026

- Das GitHub-Test-APK aus PR #134 meldet Ziel-API 36. `zipalign -c -P 16 4` war erfolgreich.
- Ein unsignierter lokaler Release-Build mit dem Stand von `fix/tagesueberblick` meldet `PAGE_ALIGNMENT_16K` und Ziel-API 36. Die `LOAD`-Segmente von `libdatastore_shared_counter.so` und `libtranslate_jni.so` sind in beiden Artefakten für `arm64-v8a` und `x86_64` auf `0x4000` ausgerichtet.
- Beide Manifeste enthalten Internet, Netzwerkstatus, Benachrichtigungen, Neustart-Empfang, AICore-Dienstbindung, Wake-Lock, Firebase-Empfang und eine paketinterne Receiver-Berechtigung.
- Das angeschlossene Samsung meldet 4.096 Byte Seitengröße. Der 16-KB-Laufzeittest, das signierte Upload-Paket und der Play-Vorabtestbericht stehen aus.

### Lokaler Vorlauf auf `main` vom 16. November 2026

- Ausgangspunkt `23d2157`. Android-Sync und Manifest-Zusammenführung erfolgreich:
  Paket `io.opennews.app`, Minimum API 24, Ziel-API 36, Name `0.1.0-alpha.1`,
  probeweise Code 17. Die acht oben genannten Berechtigungen waren vorhanden.
  `allowBackup=false` wurde im zusammengeführten Manifest geprüft.
- Mit einem temporären PKCS12-Schlüssel bestand ein Probe-Archiv nach dem
  Signieren die strenge Signaturprüfung. Der lokale Paketbau scheiterte mit
  `invalid source release: 21`, da lokal JDK 17 für Gradle verfügbar war.
- Typprüfung, 66 Unit-Tests, Web-Build und 13 Playwright-Tests waren erfolgreich.
  Die automatisierten Playwright-Tests nutzen vorbereitete Feeds. Der
  [separate Web-Vorlauf mit echten Feeds](../store/beta-validation.md#vorprüfung-mit-echten-feeds)
  ersetzt die Android-Messung für #141 nicht. Zum Zeitpunkt der Prüfung war
  kein Gerät verbunden.
- Ausstehend sind die Abnahme am endgültigen signierten Paket, die Laufzeit
  mit 16-KB-Seitengröße, Neuinstallation und Update aus Google Play und der
  Play-Vorabtestbericht.

### Signierter Kandidat vom 16. November 2026

| Prüfung | Ergebnis |
| --- | --- |
| Build | `9f6d0de`, Linux, Temurin JDK 21.0.13, lokales Android SDK |
| Paket | `build/android-release/OpenNews-4.aab`, `io.opennews.app`, `0.1.0-alpha.1`, Versionscode 4, Ziel-API 36 |
| SHA-256 des AAB | `f5492fda5d2ec041c8101e01c3b94bb1331d53b86551d75342ed6af3422c8dcb` |
| SHA-256 des öffentlichen Upload-Zertifikats | `CB:A9:22:4B:39:A6:C4:FC:6B:50:E0:13:59:8E:83:6D:AE:8B:F1:15:A4:45:A5:F4:43:2F:EE:13:89:01:07:59` |
| Signatur und Struktur | `jarsigner -verify -strict` mit Upload-Zertifikat und `bundletool validate` bestanden |
| 16-KB-Paketprüfung | `PAGE_ALIGNMENT_16K`, ZIP-Ausrichtung der daraus erzeugten APK und ELF-`LOAD`-Ausrichtung für `arm64-v8a` und `x86_64` bestanden |
| Zusammengeführtes Manifest | Acht erwartete Berechtigungen, Android-Cloud-Sicherung deaktiviert, Firebase Messaging ohne automatische Initialisierung. Im Paket fehlt eine Firebase-Projekt-ID. |
| Android-Laufzeit | APK aus Kandidat 4 auf einem API-36-Emulator mit 16.384 Byte gestartet. Das Lesezeichen des vorherigen Kandidaten ließ sich öffnen. Siehe [Android-Prüfung](../store/beta-validation.md#android-prüfung-am-16-november-2026). |
| Inhalt | Konzeptdateien und Publisher-Logos fehlen im Paket. Versionscode 4 ersetzt die früheren lokalen Kandidaten. |

Der Upload-Schlüssel liegt außerhalb des Repositorys und das Passwort im
System-Schlüsselspeicher. Das öffentliche Zertifikat für den Abgleich
liegt unter `build/android-release/OpenNews-upload-certificate.pem`.
Den Zugriff auf Schlüsseldatei und Passwort bei einem Rechnerwechsel
erhalten. Das APK aus `bundletool` verwendet für die lokale Prüfung den
Debug-Schlüssel. Google Play signiert seine APKs später selbst.
Der Abgleich in der Play Console und der Play-Vorabtestbericht bleiben offen.

## Store-Eintrag und Test

- Die [Datenschutzerklärung](../legal/datenschutz.md) mit dem tatsächlichen Betreiber, Datenschutzkontakt und den eingesetzten Diensten vervollständigen. Unter einer dauerhaften öffentlichen HTTPS-Adresse bereitstellen und aus der App verlinken.
- Datensicherheit, Inhaltsbewertung und die für Nachrichten-Apps geltenden Angaben in Play Console anhand der folgenden Vorbereitung ausfüllen.
- Aktuelle Aufnahmen für Heute, Entdecken, Leser und Video auf einem Testgerät ohne persönliche Daten erstellen. Die [README-Aufnahmen](../../README.md#screenshots) zeigen die Web-App im Handyformat und dienen als Referenz für die Motive.
- Vor Veröffentlichung mindestens Installation, Aktualisierung, Feed-Abruf, Leser, Offline-Verhalten, Benachrichtigungsberechtigung und die Übersetzung prüfen. Bei neuen persönlichen Entwicklerkonten gelten für die Produktionsfreigabe gegebenenfalls 12 Tester über 14 aufeinanderfolgende Tage.
- Die Rechte für die Volltextanzeige, Feed-Teaser, Bilder, Marken- und Quellendarstellung und Store-Aufnahmen vor der öffentlichen Verteilung beachten. [§ 87g UrhG](https://www.gesetze-im-internet.de/urhg/__87g.html) Die Debug-Pipeline liefert ausschließlich Testpakete für die Abnahme.

Quellen: [Android-Zielversionen](https://support.google.com/googleplay/android-developer/answer/11926878), [Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756), [Datensicherheit](https://support.google.com/googleplay/android-developer/answer/10787469), [Testvorgaben](https://support.google.com/googleplay/android-developer/answer/14151465).

## Inhalte im Play-Build

Der Play-Build wird mit dem vollen Funktionsumfang gebaut: Er zeigt Feed-Teaser, Vorschaubilder und Quellen-Logos, lädt im Artikelreader auf Wunsch (Opt-in über die Einstellungen) den Artikelvolltext nach, spielt Audio-, Video- und YouTube-Medien direkt in der App ab und bietet die Zusammenfassung sowie den Link zur Originalquelle an.
Der Web-KI-Proxy prüft eigene Ziele als öffentliche HTTPS-Adressen und
prüft die Adressen bei der DNS-Auflösung erneut. POST-Anfragen folgen
keinen Weiterleitungen. Die URL-Regeln sind durch Unit-Tests abgedeckt.
Die [Vorbereitung der Beta](../store/beta-validation.md) richtet sich
auf den gesamten Lese- und Medienablauf.

## Play Console – Vorbereitung der Angaben

- **App access.** Der Nachrichtenkern lässt sich ohne Konto, Abo oder
  eigenen Schlüssel prüfen. Optionale externe KI bleibt konfigurierbar.
- **News and magazine apps.** Nachrichtenaggregator. Quellenname und
  Original-Link sind sichtbar. Der bestätigte Kontakt steht im Profil.
- **Data safety.** Für einen ausschließlich internen Test ist das Formular
  laut Google ausgenommen. Vor dem geschlossenen Test anhand des
  konkreten Pakets ausfüllen. Quellenwahl, Lesezeichen, Verlauf und
  Personalisierung werden auf dem Gerät gespeichert. Manuelle Exporte,
  E-Mail-Feedback und die Standortwahl für die Datenschutzseite separat
  berücksichtigen. [Google-Hilfe zur Datensicherheit](https://support.google.com/googleplay/android-developer/answer/10787469)
- **Übertragungen prüfen.** Anbieter von Feeds, Bildern und Medien
  können Verbindungsdaten erhalten. Bei externer KI bzw. Cloud-TTS kommen je
  nach Funktion Artikel- und Auswahlinhalte sowie eingegebene Fragen hinzu
  (Android ruft konfigurierte Endpunkte direkt vom Gerät auf). Das
  `AndroidManifest.xml` deaktiviert zwar alle Firebase-Messaging-/Analytics-/ADID-/SSAID-Flags
  (`native/android/push-manifest.xml`, Push ohne `google-services.json` lokal
  per `JobScheduler`), das Data-Safety-Formular muss dennoch die Diagnose- und
  Nutzungsdaten der eingebundenen Google-ML-Kit-SDKs (`translate`,
  `genai-summarization`) berücksichtigen — fehlende FCM-Konfiguration lässt die
  ML-Kit-Datenflüsse unberührt. Vor einer pauschalen Aussage zur
  Verschlüsselung sämtliche unterstützten Abrufwege einschließlich
  eigener Feed-Adressen und eigener KI-Endpunkte prüfen.
  [ML-Kit-Angaben](https://developers.google.com/ml-kit/android-data-disclosure)
- **Content ratings und Ads.** Den Fragebogen anhand des tatsächlichen
  Angebots beantworten. Drittinhalte und eingebettete Videoplayer
  in die Prüfung einbeziehen. Die Altersfreigabe ergibt sich aus dem
  Fragebogen.

## Absturzberichte, Diagnose und Akku-Intervall

- **Android Vitals (Play Console):** Nach dem Rollout über den Google Play Store dient Android Vitals als primäre Quelle für Abstürze (Crashes) und blockierende Threads (ANRs), ohne dass OpenNews ein eigenes Tracking-SDK ausliefert.
- **Lokale Fehlerzähler (`opennews_native_diagnostics`):** Die nativen Android-Dienste (`NewsPushMonitorService`, `OpenNewsWidget`, `WidgetRefreshService`, `OpenNewsAutoMediaService`) fangen unerwartete Ausnahmen ab und schreiben ausschließlich anonymisierte Fehlerzähler inklusive auf die volle Stunde gerundetem Zeitstempel lokal in `SharedPreferences` (maximal 20 Einträge, ohne URLs, Schlüssel oder Personenbezug).
- **Stromsparende Hintergrund-Prüfung:** Der Push-Monitor nutzt unter Android feste `JobScheduler`-Intervalle von **30** oder **60 Minuten** (Standard `30` Minuten; ältere Werte werden auf `30` oder `60` Minuten begrenzt).

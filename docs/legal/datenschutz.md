# Datenschutzerklärung für OpenNews

**Stand: 12. Dezember 2026 · Version 1.0.** Diese Fassung ist die einzige gültige: Sie liegt im Projektarchiv (`docs/legal/datenschutz.md`), wird aus der App unter **Profil → Einstellungen → Datenschutz** verlinkt und ist Grundlage der Datenschutz-Angaben im Store-Eintrag. Ändert sich die Datenverarbeitung, wird diese Erklärung mit neuem Stand und neuer Version ersetzt – überall gleichzeitig.

## Verantwortlicher und Kontakt

- **Verantwortlicher:** Manuel Blasaditsch, Betreiber des OpenNews-Projekts. Ladungsfähige Anschrift und E-Mail stehen im [Impressum der Projektwebsite](https://opennews-app.pages.dev/impressum/) und im Play-Store-Kontakt des Veröffentlichers.
- **Datenschutzkontakt:** über die im Impressum/Store hinterlegte Kontaktadresse oder über [GitHub Issues](https://github.com/mixxermannipro/OpenNews/issues). Support-Anfragen aus der App laufen – je nach Konfiguration – als E-Mail-Entwurf an die dort hinterlegte Adresse (`VITE_SUPPORT_EMAIL`) oder zu diesen GitHub Issues.
- **Hosting:** Die Web-App und die Projektwebsite laufen bei **Cloudflare Pages** (Cloudflare, Inc., USA; weltweites Edge-Netz, auch in der EU). Ein selbst betriebener OpenNews-Server (Express) ist als Alternative vorgesehen. Rechtsgrundlagen, Empfänger und Drittland-Übermittlungen stehen im Überblick unten ([Art. 13 DSGVO](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/)).

## Hosting, Server-Logs und Speicherdauer (minimiert)

- **Unsere Server-Anwendung schreibt keine Zugriffsprotokolle** (keine Logdateien mit IP-Adressen, URLs oder Nutzerverhalten) und speichert keine Feed- oder Artikelinhalte. Sie protokolliert weder Abruf-Adressen noch API-Schlüssel oder gesendete Texte.
- **Einzige Ausnahme – freiwillige Fehlerdiagnose:** Nur wenn der Betreiber die Diagnose überhaupt eingeschaltet hat (`OPENNEWS_DIAGNOSTICS=1`) **und** du das Senden in der App ausdrücklich aktivierst, schreibt der Server je Meldung **nur** die Fehlerart und die auf Stunden gerundete Zeit in sein Betriebsprotokoll – ohne IP-Adresse, URL, Gerätekennung oder Fehlertext. Diese Diagnose-Zeilen werden **höchstens 30 Tage** vorgehalten und danach rotiert/gelöscht. Auf deinem Gerät bleibt der Bericht bis zu deinem eigenen Export lokal (siehe „Freiwillige Fehlerdiagnose“ unten).
- **Beim Hoster (Cloudflare)** fallen technisch Verbindungsdaten an (z. B. deine IP-Adresse, Uhrzeit, aufgerufene Adresse), die für den sicheren Betrieb nötig sind. Sie werden nach den Regeln des Hosters verarbeitet und in der Regel nach wenigen Tagen bis wenigen Wochen gelöscht; OpenNews hat darauf keinen Einfluss. Beim Verbindungsaufbau zum Server ist deine IP-Adresse für den Betreiber technisch sichtbar (Absender der Verbindung), wird aber – wie oben beschrieben – von unserer Anwendung nicht protokolliert oder gespeichert.
- **Rate-Limits** des Servers zählen Anfragen nur flüchtig im Arbeitsspeicher (z. B. pro IP für kurze Zeitfenster) und werden nicht gespeichert.

## Verarbeitung im Überblick

| Verarbeitung | Rechtsgrundlage (DSGVO) | Empfänger | Drittland | Speicherung |
| --- | --- | --- | --- | --- |
| App auf dem Gerät (Quellen, Lesezeichen, Verlauf, Interessen, Einstellungen) | Art. 6 Abs. 1 lit. b (Bereitstellung der App) | niemand – bleibt auf deinem Gerät | nein | lokal, bis du sie löschst (Einstellungen/Browser/Android) |
| Feed- & Volltext-Abruf im Web über den OpenNews-Server | Art. 6 Abs. 1 lit. b | OpenNews-Server (Cloudflare/self-hosted), danach die jeweilige Quelle | USA (Cloudflare) bzw. Standort des Servers | Server speichert nichts; IP + Quellen-URLs sieht der Server nur für die Dauer der Anfrage |
| Feed-/Medien-Abruf auf Android (direkt) und optionaler Direkt-Abruf im Web (nur mit deiner Bestätigung, Standard aus) | Art. 6 Abs. 1 lit. b bzw. lit. a (Web-Direkt-Abruf) | die jeweilige Quelle bzw. der Medien-Anbieter | je nach Quelle weltweit | keine serverseitige Speicherung durch OpenNews |
| Externe KI (Zusammenfassung, Fragen, Perspektiven, Wochenrückblick) – nur mit deinem Schlüssel/Setup | Art. 6 Abs. 1 lit. a (Einwilligung durch Konfiguration) | der von dir gewählte Anbieter (Google, OpenAI, Anthropic, Mistral, OpenRouter oder dein Endpunkt) | USA bzw. Anbieter-Standort | beim Anbieter nach dessen Bedingungen; unser Proxy-Server speichert Text/Schlüssel nicht |
| Cloud-Vorlesen (TTS) – nur mit deinem Schlüssel/Setup | Art. 6 Abs. 1 lit. a | der gewählte Anbieter (Google, OpenAI, ElevenLabs oder dein Endpunkt) | USA bzw. Anbieter-Standort | wie oben; Audio-Antworten werden lokal zwischengespeichert |
| Systemstimme, lokale KI („auf diesem Gerät“), ML-Kit-Übersetzung | Art. 6 Abs. 1 lit. b | niemand (Modell-Downloads bei Google, USA) | Modell-Download: USA | Verarbeitung auf dem Gerät |
| Eingebettete Medien (YouTube u. a.), Radio-Streams, Bilder | Art. 6 Abs. 1 lit. b | der jeweilige Anbieter (z. B. Google/YouTube, USA) | je nach Anbieter | nach Bedingungen des Anbieters |
| Freiwillige Fehlerdiagnose (nur mit deiner Aktivierung) | Art. 6 Abs. 1 lit. a | optional der OpenNews-Server (nur Fehlerart + Stunde) | USA (Cloudflare) | lokal bis zu deinem Export; Server: höchstens 30 Tage (siehe oben) |
| Support-Nachrichten (E-Mail/GitHub Issues) | Art. 6 Abs. 1 lit. b | Betreiber (E-Mail-Postfach/GitHub) | USA (GitHub) | bis Abschluss der Anfrage, danach Löschung, soweit keine Aufbewahrungspflichten bestehen |
| Transparenz-Log | Art. 6 Abs. 1 lit. b | niemand – nur lokal in der App sichtbar | nein | lokal (max. 200 Einträge, nur Zeitpunkt/Art/Empfänger), löschbar in der App |

## Daten auf dem Gerät

OpenNews speichert Quellen, Lesezeichen, Reaktionen, Leseverlauf, Interessen und Einstellungen auf dem Gerät. Optionale API-Schlüssel für externe KI oder Cloud-Stimmen werden auf **Android** im hardwaregestützten Android Keystore AES-256-GCM-verschlüsselt (`SecureSecrets`) abgelegt. Im **Web und in der PWA** werden API-Schlüssel standardmäßig nur flüchtig im `sessionStorage` für die laufende Browser-Sitzung gehalten (`webSecretStorage`); eine dauerhafte Speicherung im `localStorage` erfolgt nur nach ausdrücklicher Aktivierung durch den Nutzer mit Warnhinweis. Die App nutzt die übrigen lokalen Daten für Anzeige und Empfehlungen. Du kannst die gelernten Gewichte in der App zurücksetzen. Die Android-Einstellungen können die lokalen App-Daten löschen. Im Browser kannst du die Website-Daten löschen.
OpenNews deaktiviert die automatische Android-Cloud-Sicherung seiner App-Daten. Eine manuelle Sicherung ist über den Export in den Einstellungen möglich – auf Wunsch **verschlüsselt mit einer Passphrase** (AES-GCM); die Datei ist dann ohne die Passphrase nicht lesbar (auch nicht für uns). API-Schlüssel werden in keiner Sicherung gespeichert.
Das Android-Widget speichert je Ansicht bis zu 24 Meldungen mit ihrem Merkstatus, aktive Stummschalt-Begriffe sowie die abonnierten Feed-Adressen und `ETag`/`Last-Modified`-Cache-Marker ausschließlich im lokalen App-Speicher; Artikel-Vorschaubilder werden optional über `WidgetImageCache` (maximal 40 herunterskalierte Dateien lokal im Cache) vorgehalten. App-Sprache, Farbwahl, Filter-, Anzeige- und Aktualisierungseinstellungen jedes Widgets bleiben ebenfalls lokal. Wenn in den Widget-Einstellungen eine automatische Hintergrund-Aktualisierung aktiv ist (Standard: alle 30 Minuten; konfigurierbar zwischen Aus, 15 Min., 30 Min., 1 Std., 2 Std. und 4 Std.) oder du auf „Aktualisieren“ tippst, ruft der Android-Dienst `WidgetRefreshService` die abonnierten Feeds bei bestehender Netzwerkverbindung direkt vom Gerät aus ab – ohne OpenNews-Server. Bei **Aus (nur manuell)** lädt das Widget im Hintergrund ohne Tippen keine Daten aus dem Internet. **iOS / WidgetKit** ist derzeit nicht gebaut, nicht getestet und nicht verfügbar (nur Entwurfsdateien in `native/ios/`).
Die Android-Auto-Integration speichert Audio-Quellenauswahl, Autoplay-, WLAN-Vorab-Cache- und Radio-Schalter, gespeicherte Radio-Favoriten, die Hör-Warteschlange, Abspielpositionen sowie zwischengespeicherte Episoden-Metadaten (inkl. `ETag`/`Last-Modified`-Cache-Marker) lokal im App-Speicher (`opennews-auto` / `opennews-auto-http-cache`). Ist das automatische Vorladen im WLAN aktiviert, lädt `AutoAudioCache` die neuesten kurzen Nachrichten-Updates (bis maximal 50 MB lokalem Cache) ausschließlich über ungetaktetes WLAN für den Offline-Start im Fahrzeug vor. Beim Verbinden mit Android Auto oder bei aktivierter Direktaktualisierung ruft `OpenNewsAutoMediaService` / `AutoFeedFetcher` die Podcast-RSS-Feeds sowie die 72 Live-Radio-Streams direkt per HTTPS beim jeweiligen Sender bzw. Anbieter ab – ohne OpenNews-Server.


## Abruf von Nachrichten und Medien

Die Android-App ruft Feeds, Vorschaubilder und — nur bei aktiviertem Quellen-Opt-in — beim Öffnen eines Artikels nach Möglichkeit den Artikelvolltext direkt von der Quelle ab (ohne serverseitigen Zwischenspeicher). Standardmäßig zeigt der Reader die Feed-Vorschau mit Link zum Original. Außerdem können eingebettete Medien (Audio, Video, YouTube) sowie Live-Nachrichtenradio-Streams per HTTPS direkt in der App bzw. in Android Auto abgespielt werden. Beim Abruf können Quellen, Radiosender und Medienanbieter deine IP-Adresse und technische Verbindungsdaten sehen. Die Web-App verwendet für Feed- und opt-in Volltextabrufe einen OpenNews-Server (ohne Caching von Volltexten, unter Beachtung von `noarchive`/`noai`, Paywall-Markern und Domain-Opt-outs); Live-Radio-Streams und Audio-Dateien werden im Browser direkt vom jeweiligen Sender über HTTPS geladen. **Ehrlich gesagt: Beim Feed-Abruf im Web sieht der OpenNews-Server deine IP-Adresse und die URLs deiner abonnierten Quellen** – er braucht sie, um die Feeds für dich zu laden. Er speichert sie nicht (siehe „Hosting, Server-Logs“). **Auf Android läuft der Abruf direkt** vom Gerät zu den Quellen, ohne OpenNews-Server. **Fällt der eigene Server im Web aus, lädt die App nicht automatisch direkt nach** – ein Direkt-Abruf startet nur, wenn du ihn vorher ausdrücklich in den Datenschutz-Einstellungen eingeschaltet hast (Standard: aus). Der Server verarbeitet für Feed- und Artikelabrufe die angeforderten Adressen und die zur Verbindung nötigen Daten. Eingebettete YouTube-Videos stellen eine Verbindung zu YouTube her. Die Artikelansicht verlinkt auch zur Originalquelle. Die einheitliche Suche über Nachrichten, Podcasts, Videos, eigene Quellen und Radiosender läuft vollständig lokal auf dem Gerät; Suchbegriffe werden nicht an Server gesendet (`/api/feeds/discover` wird ausschließlich nach ausdrücklicher Nutzeraktion aufgerufen). Radio-Favoriten, letzte Suchbegriffe (`opennews_recent_searches`) und die lokalen Radio-Abspielzähler (`opennews_radio_play_counts`, nur Sender-ID und Anzahl, für die Sortierung der Senderliste) bleiben lokal auf dem Gerät; sie lassen sich unter **Einstellungen → Datenschutz** über „Radio-Nutzung löschen“ bzw. im Browser/Gerät löschen.

## Optionale Funktionen

- **Geräte-Abgleich ohne Cloud (nur nach ausdrücklichem Einschalten, Standard: aus).** Wenn du den Abgleich aktivierst, werden Einstellungen, Quellen-Abos, Lesezeichen, Gelesen-Status, Interessen und Reader-Einstellungen zwischen deinen eigenen Geräten abgeglichen – ausschließlich innerhalb deines Heim-WLANs: Ein Gerät mit OpenNews-Server (z. B. Heim-PC) hält das Dokument nur im Arbeitsspeicher und gibt es per zufälligem Token (QR-Kopplung) nur an deine gekoppelten Geräte heraus; es wird nichts an einen externen Server oder in eine Cloud übertragen und kein Konto angelegt. Alternativ kannst du eine Abgleichs-Datei exportieren/importieren; wie sie zum anderen Gerät kommt, entscheidest allein du. API-Schlüssel werden beim Profil-Export und beim Abgleich nie mitübertragen. Die Kamera wird nur auf deinen ausdrücklichen Klick zum Scannen des QR-Codes genutzt. Details: [`docs/funktionen.md`](../funktionen.md).

- **Externe KI & Cloud-Stimmen (Web-Proxy vs. Android Direktabruf).** Wenn du eine externe KI oder Cloud-TTS-Stimme konfigurierst, erhält der gewählte Dienst den Authentifizierungsschlüssel (falls gesetzt) und die jeweils benötigten Textinhalte (mit aktivierter automatischer Zusammenfassung schon beim Öffnen eines Artikels). Zur Auswahl stehen Google Gemini, OpenAI, Anthropic, Mistral AI, ElevenLabs (Cloud-TTS) sowie OpenRouter oder ein selbst eingetragener kompatibler Endpunkt. Auf **Android** sendet die App die Anfragen direkt vom Gerät per HTTPS an den gewählten Anbieter. Im **Web / in der PWA** reicht der OpenNews-Server Anfragen mit hinterlegtem API-Schlüssel über `POST /api/ai/proxy` bzw. `POST /api/tts/proxy` (mit `Cache-Control: no-store`) ausschließlich an den gewählten Anbieter weiter: Weder API-Schlüssel noch Artikel- oder Prompt-Inhalte werden serverseitig gespeichert, zwischengespeichert oder in Fehler- bzw. Betriebslogs protokolliert (Fehlermeldungen des Anbieters durchlaufen `safeUpstreamErrorMessage`/`redactSecrets`). Ein selbst eingetragener KI-Endpunkt ohne API-Schlüssel sowie die lokale Chrome Prompt API werden im Browser direkt aufgerufen. Nutzung und Speicherdauer beim gewählten externen Dienst richten sich nach dessen Bedingungen.
- **Android-Übersetzung.** Die App verwendet Google ML Kit (`com.google.mlkit:translate`). Benötigte Sprachmodelle werden über WLAN von Google geladen; die Übersetzung selbst findet auf dem Gerät statt. Google beschreibt Modellabrufe sowie Leistungs- und Nutzungsmetriken des SDK. Die Android-Übersetzung kann unter anderem Geräteinformationen, eine installationsbezogene Kennung und Angaben zur Sprachkonfiguration übertragen; Google nennt dafür auch Firebase Remote Config und Firebase Installations zur Diagnose — unabhängig von Firebase Cloud Messaging. Eingabetext und Übersetzung verbleiben bei dieser Funktion auf dem Gerät. [ML-Kit-Datenschutzhinweise](https://developers.google.com/ml-kit/terms) · [Angaben zu ML Kit Translate](https://developers.google.com/ml-kit/android-data-disclosure)
- **Android-Benachrichtigungen.** Die App bindet das Firebase-Messaging-SDK (`firebase-messaging`) für optionale Push-Themenabos ein, deaktiviert im `AndroidManifest.xml` (`native/android/push-manifest.xml`) jedoch ausdrücklich automatische Initialisierung und Datensammlung (`firebase_messaging_auto_init_enabled=false`, `firebase_data_collection_default_enabled=false`, `firebase_analytics_collection_enabled=false`, `firebase_analytics_collection_deactivated=true`, `google_analytics_adid_collection_enabled=false`, `google_analytics_ssaid_collection_enabled=false`). Da das Projekt ohne `google-services.json` bzw. zentrale Firebase-Projektkonfiguration ausgeliefert wird (`FirebaseApp.getApps` ist leer), gibt es keinen zentralen Push-Server: Ausschließlich der lokale Hintergrund-Dienst `NewsPushMonitorService` (über Android `JobScheduler`, konfigurierbar alle 30 oder 60 Minuten innerhalb deines Zeitfensters) prüft abonnierte Feeds direkt vom Gerät aus. Nur in eigenen Builds mit hinterlegter Firebase-Projektkonfiguration und aktiver Einwilligung würde `NewsPush` zusätzlich FCM-Themenabos aktivieren. Im Browser kann auf Wunsch die Browser-Benachrichtigungs-API genutzt werden. Beim Aktivieren von Eilmeldungen oder der täglichen Erinnerung fragt OpenNews über Android nach der Berechtigung; bei Sperre führt die App zu den Android-Einstellungen.

## Datenschutzkontakt und Betroffenenrechte

Für eine Anfrage zum Datenschutz nutze den oben genannten Kontakt.
Je nach Voraussetzungen hast du Rechte auf Auskunft, Berichtigung, Löschung,
Einschränkung der Verarbeitung und Datenübertragbarkeit. Du kannst dich bei
einer Datenschutzaufsichtsbehörde beschweren. Bei einwilligungsbasierter
Verarbeitung kannst du deine Einwilligung für die Zukunft widerrufen. Bei
einer Verarbeitung aufgrund berechtigter Interessen kann ein Widerspruchsrecht
bestehen.

## Kontakt und Beta-Feedback

**Profil → Kontakt und Feedback** öffnet den konfigurierten Support-Kontakt
(`VITE_SUPPORT_EMAIL` als E-Mail-Entwurf oder den Projekt-Kontakt unter GitHub Issues).
Text und Anhänge bestimmst du selbst. Der Betreiber verarbeitet deine Nachricht
zur Bearbeitung deiner Anfrage (Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO).
Gespeichert wird sie bis zum Abschluss deines Anliegens und danach gelöscht,
soweit keine gesetzlichen Aufbewahrungspflichten (z. B. Handels-/Steuerrecht)
entgegenstehen. GitHub Issues werden bei GitHub (USA) verarbeitet.

## Transparenz-Log (nur auf deinem Gerät)

Unter **Profil → Einstellungen → Datenschutz** zeigt dir die App ein lokales Transparenz-Log: wann zuletzt ein Feed-Abruf, eine KI-Anfrage, ein Vorlesen oder ein Volltext-Abruf stattfand, an wen (z. B. „OpenNews-Server“, „Google Gemini“, „Direktabruf bei der Quelle“) und auf welchem Weg. Das Log enthält **keine Inhalte** – keine Artikeltexte, keine Fragen, keine Schlüssel, keine vollständigen Adressen mit Pfaden. Es bleibt auf deinem Gerät (max. 200 Einträge) und lässt sich dort löschen.

## Freiwillige Fehlerdiagnose

Die optionale Diagnose speichert Fehlerarten und auf Stunden gerundete Zeiten lokal (auf Android ergänzend über `NativeDiagnostics` für lokale Hintergrund-Diagnosezähler). Sie erfasst keine Artikel- oder Feed-Adressen, Schlüssel, Gerätekennungen oder Fehlertexte. Der Bericht bleibt auf deinem Gerät, bis du ihn selbst exportierst und weitergibst. Beim Ausschalten löscht OpenNews die gespeicherten Diagnoseeinträge.

Bei selbst betriebenen Web-Installationen kann der Betreiber den Empfang mit `OPENNEWS_DIAGNOSTICS=1` aktivieren. Nutzer müssen das Senden separat einschalten. Der Browser sendet nur die Fehlerart. Der Server schreibt diese mit der auf Stunden gerundeten Empfangszeit in sein Betriebsprotokoll. Das Diagnoseprotokoll enthält keine IP-Adresse, URL, Gerätekennung oder Fehlertexte. Beim Verbindungsaufbau ist die IP-Adresse für den Betreiber technisch sichtbar. Für den Diagnosepfad sollten im vorgeschalteten Webserver keine Zugriffsprotokolle geführt werden. Diagnose-Zeilen werden höchstens 30 Tage vorgehalten und danach rotiert/gelöscht (siehe „Hosting, Server-Logs“). Die Android-App verwendet weiterhin den lokalen Export.

KI-Ergebnisse aus Zusammenfassungen und Tagesüberblicken werden lokal in
IndexedDB gespeichert. Die Feed-Aufbewahrungsdauer gilt auch für diese
Ergebnisse (standardmäßig vier Tage). Unter **Gespeichert → Gelesen** löscht
„Verlauf und KI-Ergebnisse löschen“ beide Datensammlungen.

Bei **Frag den Artikel** erhält der eingerichtete KI-Anbieter die eingegebene
Frage und bis zu 12.000 Zeichen des ursprünglichen Artikeltexts. Antworten
werden wie Zusammenfassungen befristet auf dem Gerät gespeichert.

Beim **Perspektivenvergleich** erhält der eingerichtete KI-Anbieter
Überschriften, Quellennamen und Kurztexte von bis zu sechs Quellen derselben
Meldungsgruppe. Der Vergleich wird befristet auf dem Gerät gespeichert.

Beim **Wochenrückblick** wählt die App passende Lesezeichen und Likes lokal
aus. Erst beim Erstellen gehen bis zu acht Überschriften, Quellennamen und
Kurztexte an den eingerichteten KI-Anbieter. Das Ergebnis wird pro Woche und
Artikelauswahl befristet auf dem Gerät gespeichert.

Bei **Auf diesem Gerät** verarbeitet Gemini Nano Artikeltexte lokal. Chrome
benötigt die Prompt API, Android die ML-Kit-Schnittstelle und einen passenden
AICore-Dienst. Beim erstmaligen Start kann ein Modell-Download anfallen.
Android unterstützt hier längere englische Artikel und einen Stichpunkt. Google nennt für die Diagnose und Nutzungsanalyse von ML Kit GenAI unter anderem Kennungen sowie Sprach- und Leistungsdaten. [Angaben zu ML Kit GenAI](https://developers.google.com/ml-kit/android-data-disclosure#genai)

Die Android-Erinnerung für den Tagesüberblick wird auf dem Gerät geplant.
Uhrzeit, Einwilligung und die zuletzt geladene Schlagzeile bleiben lokal.
Beim Erinnern wird keine KI-Anfrage ausgelöst. Android kann die Zustellung
im Stromsparmodus verzögern.

Bei **Transkript zusammenfassen** lädt OpenNews eine vom Feed angegebene
Datei (VTT, SRT oder Text) über HTTPS. Im Web vermittelt der OpenNews-Server,
auf Android ruft das Gerät die Datei direkt ab. An die eingerichtete KI gehen
der Titel und bis zu 18.000 Zeichen des Transkripts. Das Ergebnis bleibt
befristet im lokalen KI-Speicher. OpenNews transkribiert keine Audio- oder
Videospuren und ruft keine im YouTube-Player eingebetteten Untertitel ab.

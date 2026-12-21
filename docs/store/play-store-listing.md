# OpenNews bei Google Play

Name in beiden Sprachen **OpenNews**. Kategorie **Nachrichten & Zeitschriften**.
Das Android-Paket heißt `io.opennews.app`. Die App ist kostenlos.

## Deutsch (Deutschland)

**Kurzbeschreibung**

> Nachrichten aus deinen Quellen. Als Tagesüberblick oder chronologisch.

**Vollständige Beschreibung**

OpenNews bündelt Nachrichten aus deinen gewählten Quellen – ohne Werbung, ohne Konto und ohne Tracking.

HIGHLIGHTS
• Drei klare Ansichten: „Heute“ für wichtige Meldungen, „Für dich“ nach deinen Interessen und „Neueste“ chronologisch
• Eigene Quellen & RSS-Feeds hinzufügen sowie Abos per OPML importieren und exportieren
• Ruhige Artikelansicht mit optionalem Volltext-Abruf pro Quelle, Perspektivenvergleich über mehrere Medien ohne API-Schlüssel und Link zur Originalquelle
• Artikel & Zitate als Bild-Karten sowie Tracking-freie Links teilen; Tagesüberblick direkt lesen oder vorlesen lassen
• Scrollbarer Nachrichtenfeed als Android-Widget mit eigenen Filtern und Layouts
• Optionale Vor-Ort-Übersetzung englischer Artikel und frei konfigurierbare KI-Funktionen mit eigenem Schlüssel

DATENSCHUTZ IM FOKUS
Deine Quellenauswahl, Lesezeichen, dein Leseverlauf und die Personalisierung bleiben auf deinem Gerät. Für den Einstieg ist kein Konto nötig.

OpenNews ist Open Source (AGPL-3.0-or-later). Quellcode und Drittlizenzen: https://github.com/mixxermannipro/OpenNews/blob/main/THIRD_PARTY_NOTICES.md

## English

**Short description**

> News from your sources, in a daily briefing or in chronological order.

**Full description**

OpenNews brings together news from the sources you follow — with no ads, no account and no tracking.

HIGHLIGHTS
• Three clear views: "Today" for key stories, "For you" tailored to your interests and "Latest" in chronological order
• Discover topics and publishers, add your own RSS feeds, and import or export OPML lists
• Clean article reader with optional per-source full-text loading, zero-API multi-outlet perspectives, and direct link to the original
• Share clean tracking-free links and editorial quote/article image cards, or listen to your daily briefing read aloud
• Scrollable Android home screen news widget with its own filters and layouts
• Optional on-device translation for English articles and bring-your-own-key AI tools

PRIVACY FIRST
Your selected sources, bookmarks, reading history and personalisation stay on your device. No account is required to start reading.

OpenNews is open source (AGPL-3.0-or-later). Source code and third-party licenses: https://github.com/mixxermannipro/OpenNews/blob/main/THIRD_PARTY_NOTICES.md

## Datensicherheit (Play Console) – ausgefüllte Angaben (Issue #274)

Stand: 12. Dezember 2026. Grundlage ist die Datenschutzerklärung (Version 1.0, `docs/legal/datenschutz.md`). Nur angeben, was die App/die eingebundenen SDKs wirklich tun:

| Play-Kategorie | Erfasst? | Details (wahrheitsgemäß ausfüllen) |
| --- | --- | --- |
| Persönliche Daten (Name, Adresse, E-Mail, Telefon) | **Nein** | Kein Konto, keine Registrierung. Support läuft nur über vom Nutzer selbst gesendete Nachrichten außerhalb des Formulars. |
| Standort | **Nein** | Kein GPS/Standortzugriff. Die Region ist eine manuelle Einstellung und bleibt auf dem Gerät. |
| Finanzielle Daten | **Nein** | Keine Zahlungsdaten. Vom Nutzer hinterlegte KI-Schlüssel sind dessen eigene Anbieter-Schlüssel, werden verschlüsselt auf dem Gerät gespeichert und nie an OpenNews gesendet (im Web nur kurz durch den eigenen Server des Nutzers gereicht, nicht gespeichert). |
| Gesundheit, Nachrichten* (Inhalte) | **Nein** (als Erfassung) | Gelesene Artikel, Verlauf und Interessen bleiben auf dem Gerät (lokale Personalisierung). Sie werden nicht an OpenNews übertragen. (*Google-Kategorien „Web browsing"/„App activity" werden dadurch nicht erfasst, solange nichts off-device geht.) |
| Fotos/Videos/Dateien | **Nein** (außer Nutzer-Aktionen) | Keine Erfassung. Nutzer gewählte Backup-/OPML-Dateien bleiben lokal bzw. gehen nur an den vom Nutzer gewählten Ort. |
| Audio-Dateien / Sprachdaten | **Geteilt, nutzerinitiiert** | Nur wenn der Nutzer Cloud-Vorlesen mit eigenem Schlüssel einrichtet und abspielt: Der vorzulesende Text geht an den gewählten TTS-Anbieter (Google/OpenAI/ElevenLabs/eigener Endpunkt) bzw. im Web kurz über den OpenNews-Server (keine Speicherung). Zweck: App-Funktionalität. Verschlüsselt übertragen (HTTPS, außer nutzergewählter HTTP-Endpunkt). |
| Nachrichten / Nutzerinhalte (KI) | **Geteilt, nutzerinitiiert** | Nur mit Einrichtung eines KI-Anbieters: Artikeltext-Auszüge (bis ca. 6.000 Zeichen, „Frage an den Artikel" bis ca. 12.000) plus ggf. die Nutzerfrage gehen an den gewählten Anbieter (Google/OpenAI/Anthropic/Mistral/OpenRouter/eigener Endpunkt) bzw. im Web kurz über den OpenNews-Server (keine Speicherung). Zweck: App-Funktionalität. |
| Geräte- oder andere IDs | **Durch Google-SDK möglich** | Google ML Kit (optionale Übersetzung/On-Device-Zusammenfassung) kann installationsbezogene Kennungen und technische Diagnosedaten an Google übermitteln, wenn die optionalen Funktionen genutzt werden (s. ML-Kit-Offenlegung). Firebase Messaging ist im Auslieferungsstand deaktiviert (kein Auto-Init, keine Sammlung, kein `google-services.json`, keine Analytics/ADID/SSAID) – keine Erfassung darüber. |
| Diagnose | **Optional, nutzerinitiiert** | Nur wenn der Nutzer die freiwillige Fehlerdiagnose aktiviert und sendet: Fehlerart + auf Stunden gerundete Zeit (keine IP, keine URL, keine Inhalte). Server-seitig höchstens 30 Tage. ML-Kit-Diagnose siehe oben. |
| Internet-Aktivität (Feed-Abruf) | **Technisch sichtbar für Empfänger** | Auf Android ruft das Gerät Feeds/Medien direkt beim jeweiligen Anbieter ab – der Anbieter sieht die IP-Adresse (normale HTTP-Anfrage, kein OpenNews-Tracking). Im Web übernimmt das der OpenNews-Server des Nutzers/Betreibers (sieht IP + Quellen-URLs, speichert sie nicht). |
| Datenverschlüsselung bei Übertragung | **Ja** (HTTPS), außer nutzergewählte HTTP-Quellen/Endpunkte | Feed-Quellen können vom Nutzer als HTTP eingetragen sein; das ist Nutzerentscheidung. |
| Löschung von Daten | **Ja** | Alle Nutzerdaten liegen lokal und sind in der App bzw. den Android-Einstellungen löschbar. Server-seitig speichert OpenNews keine Nutzerdaten außer optionalen Diagnose-Zählern (max. 30 Tage). |
| Unabhängige Sicherheitsprüfung | **Nein** | Keine externe Prüfung behauptet. |

Hinweis fürs Formular: „Geteilt" bedeutet hier immer: nur an den vom Nutzer gewählten/vom Nutzer aufgerufenen Empfänger, nie zu Werbung, nie Verkauf, nie Tracking. Die Erklärung „Daten werden nicht zu Tracking-Zwecken gesammelt" ist zutreffend.

## Grafik und Telefon-Screenshots

- App-Symbol: [bestehendes OpenNews-Symbol](../../public/pwa-512x512.png) in
  512 × 512 px. Grafikdatei vor Upload gegen die Store-Vorschau prüfen.
- [Feature-Grafik](assets/feature-graphic.png): 1024 × 500 px,
  PNG ohne Transparenz. Für beide Sprachen verwendbar.
- Aktuelle Telefon-Aufnahmen (1080 × 1920 px) vor dem Store-Upload lokal
  unter `build/android-release/screenshots-<datum>/` ablegen. Die Ordner `de/`
  und `en/` enthalten die deutsche und englische App-Ansicht mit
  Beispielmeldungen. Motive für beide Store-Einträge sind Heute, Für dich,
  Neueste, Entdecken, Artikelansicht und Video & Audio. Die Aufnahmen bleiben
  außerhalb von Git.


[Google-Vorgaben für Grafiken](https://support.google.com/googleplay/android-developer/answer/9866151)

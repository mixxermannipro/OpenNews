# OpenNews – Produktumfang (v0.4.0)

OpenNews bündelt Nachrichten aus selbst gewählten RSS-, Atom-, JSON- und Podcast-Feeds ohne Benutzerkonto, Werbung oder externes Tracking. Auswahl, Personalisierung, Lesezeichen und Einstellungen bleiben lokal auf dem Gerät.

## Kernfunktionen (v0.2 Core Scope)

Diese Module sind fester Bestandteil jeder OpenNews-Installation und lassen sich nicht aus Versehen abschalten:

- **Quellen & Starter-Pakete:** Durchsuchen und abonnieren von kuratierten Quellen, OPML-Import/Export und eigene Feed-URLs (`SourcesManager`).
- **Startseiten-Feed (`Heute`, `Für dich`, `Neueste`):** Personalisierte Sortierung lokal auf dem Gerät, Inline-**2-Minuten-Briefing** auf `Heute`, dynamischer Regionsfilter, **„Frei lesbar“**-Schalter und Dubletten-Clustering (`HomeView`).
- **Artikel-Reader:** Bereinigte Leseansicht, **Zero-API-Perspektivenvergleich** („So berichten N Quellen“), 1-Klick-Quellenfolge-Button, Vorlesefunktion (System-TTS), Lesezeichen, Leseliste, Typografie-Modi, **Tracking-freie Links**, teilbare **Zitat-/Artikel-Karten (PNG)** und **Opt-in-Volltextabruf pro Quelle** (`ArticleReaderModal`).
- **Lokale Personalisierung & Profile:** Gewichte pro Thema/Quelle/Schlagwort mit automatischem 21-Tage-Zerfall sowie Diagnose-Einblick (`Preferences`).
- **Sicherung & Import:** Vollständiger Profil-Export/Import (Schema v3, optional passphrase-verschlüsselt) inklusive Abos, Einstellungen, Lesezeichen und Personalisierung (`deviceBackup.ts` / `storage.ts`). Dazu optionaler **Geräte-Abgleich ohne Cloud** im selben WLAN (`deviceSync.ts`, Standard aus).
- **Android-Homescreen-Widget:** Konfigurierbares Widget für `Heute`, `Für dich` und `Neueste` (`OpenNewsWidget.java`).

## Optionale Zusatzmodule

Es gibt keine Feature-Flags mehr (seit #283 durch die vereinfachten Einstellungen ersetzt). Zusatzmodule sind über ihre jeweiligen Einstellungen steuerbar – u. a. über die gewünschten Inhalts-Formate und den Schalter „Medien ausblenden":

- **Tagesüberblick & Erinnerung:** Geführtes Audio-/Lese-Briefing inklusive täglicher Android-Erinnerung.
- **Live-Nachrichtenradio:** Kuratierte Live-Streams öffentlich-rechtlicher und internationaler Sender.
- **Hochformat-Clips:** Vertikaler Video-Stream aus passenden Feed-Videos.
- **KI-Wochenrückblick:** Lokale oder BYOK-gestützte Auswertung der gelesenen Themen.
- **Cloud-Vorlesestimmen:** Optionale externe Stimmen (Google Gemini, OpenAI, Custom) zusätzlich zur Systemstimme.
- **Benachrichtigungen:** Stromsparende Android-Feed-Prüfung alle 30 oder 60 Minuten ohne zentralen Push-Server.
- **Android Auto:** Lokaler Audio-Podcast-Katalog für das Fahrzeug (wird nur angezeigt, wenn Android Auto genutzt wurde).

## Plattform-Status (Stand v0.4.0)

- **Web-App & PWA:** Aktiv gebaut, getestet und unter Cloudflare Pages betrieben.
- **Android (Capacitor 8):** Aktiv gebaut, per JUnit und Gradle getestet und signiert für Google Play vorbereitet.
- **iOS / WidgetKit:** Derzeit **nicht gebaut, nicht auf Geräten getestet und nicht verfügbar** (nur vorbereitende Entwurfsdateien in `native/ios/`, siehe [docs/platform/ios-widget.md](docs/platform/ios-widget.md)).

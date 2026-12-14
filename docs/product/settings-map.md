# Einstellungs-Inventar (`docs/product/settings-map.md`)

Vollständige Bestandsaufnahme aller Einstellungen in OpenNews direkt aus dem Code (`src/components/Preferences.tsx`, `src/components/SettingsView.tsx`, `src/components/settings/*.tsx`, `src/components/DailyBriefingSettings.tsx`, `src/components/DiagnosticsSettings.tsx`, `src/hooks/*.ts`, `src/lib/preferences.ts`).

## Übersicht: Vereinfachte Ordnung (Issue #276)

Die Einstellungen sind auf das Wesentliche reduziert, ohne Funktionen zu entfernen:

| Bereich | Interner Schlüssel | Zweck |
|---|---|---|
| **Inhalte & Sprache** | `ProfilePage: 'content'` (Alias `'language'`/`'feed'`) | Einziger Ort für App-Sprache, Land/Region & Inhaltssprachen (verständlich erklärt), Themen & Starterpakete als ein gemeinsamer Weg, Startansicht, Aufbewahrung, einzelner Schalter **Medien ausblenden** |
| **Quellen** | `SettingsSectionTab: 'sources'` | Abonnierte Quellen, Starterpakete (setzen Quellen + passende Themen), „Für dich“-Vorschläge, eigene Feeds, OPML, Volltext pro Quelle |
| **Audio & Sprache** | `SettingsSectionTab: 'audio'` | Vorlesen (Systemstimme standardmäßig), Hintergrundwiedergabe, Android Auto *(nur auf Android sichtbar, wenn Android Auto genutzt wurde)*; eingeklappt *Cloud-Stimmen (BYOK)* |
| **Benachrichtigungen** | `SettingsSectionTab: 'notifications'` | Hinweise ein/aus, nur Eilmeldungen, Themen, Ruhezeiten, Test-Hinweis, Android-Tagesbriefing |
| **Aussehen & Lesen** | `ProfilePage: 'appearance'` (Alias `'reader'`) | Einheitliches Design (System/Hell/Dunkel) & einheitliche Schriftgröße (S/M/L) für App und Reader, Artikelschrift (Sans/Serif), einzelner **Kompaktmodus**-Schalter, Zeitungsmodus, Animationen, Haptik, Auto-Übersetzung *(Android)* |
| **KI (optional)** | `SettingsSectionTab: 'ai'` | Lokale Empfehlungen zurücksetzen, Zusammenfassungsstil, optional eigener KI-Anbieter (BYOK) |
| **Daten & Datenschutz** | `ProfilePage: 'privacy'` | Datenschutz-Hinweise, Sicherung exportieren/importieren, Radio-Nutzung löschen, empfohlene Einstellungen übernehmen |
| **Über** | `ProfilePage: 'about'` | Version, Build, Lizenz, Quellcode, Datenschutzerklärung, Impressum |
| **Entwickler-Optionen** *(eingeklappt)* | `data-testid="settings-developer-drawer"` | Eigener KI-HTTPS-Endpunkt (`#ai-endpoint`), eigener Vorlese-HTTPS-Endpunkt (`#tts-endpoint`), dauerhafte Browser-API-Schlüssel *(Web)*, Diagnose & Fehlerprotokolle |

## Aktive Einstellungen

| # | Einstellung | Bereich | Standardwert | Speicherort / Migration |
|---|---|---|---|---|
| 1 | **App-Sprache** (`language`) | Inhalte & Sprache | `'system'` | `opennews_preferences.language` |
| 2 | **Land / Region** (`region`) | Inhalte & Sprache | Automatisch erkannt | `opennews_preferences.region` |
| 3 | **Inhaltssprachen** (`contentLanguages`) | Inhalte & Sprache | Aus Region/Sprache | `opennews_preferences.contentLanguages` |
| 4 | **Themen & Starterpakete** (`topics`, `STARTER_PACKS`) | Inhalte & Sprache & Quellen | `[]` | `opennews_preferences.topics` + `opennews_sources` |
| 5 | **Ansicht beim Start** (`home`) | Inhalte & Sprache | `'Heute'` | `opennews_preferences.home` |
| 6 | **Feed-Beiträge aufbewahren** (`retention`) | Inhalte & Sprache | `'4'` (4 Tage) | `opennews_preferences.retention` |
| 7 | **Medien ausblenden** (`hideMedia`) | Inhalte & Sprache | `false` | `opennews_preferences.hideMedia` |
| 7b | **Nur frei lesbare Artikel** (`hidePaywalled`) | Inhalte & Sprache + Startseite | `false` | `opennews_preferences.hidePaywalled` |
| 8 | **Quellen, eigene Feeds, OPML, Volltext** | Quellen (`sources`) | Aus Onboarding / freie Quellen an | `opennews_sources`, `opennews_preferences.fullTextSourceIds` / `fullTextDisabledSourceIds` |
| 9 | **Vorlesen & Cloud-TTS** (`ttsConfig`) | Audio & Sprache | `'system'` | `opennews_tts_config` |
| 10 | **Hintergrundwiedergabe** (`backgroundPlayback`) | Audio & Sprache | `true` | `opennews_bg_playback` |
| 11 | **Android Auto** (`androidAutoSettings`) | Audio & Sprache *(nur Android + Auto genutzt)* | Alle an | `opennews_android_auto` + `AutoAudioStore.usedInCar` |
| 12 | **Benachrichtigungen & Tagesbriefing** | Benachrichtigungen | Aus | `opennews_notifications`, `opennews_daily_briefing` |
| 13 | **Design (App & Reader)** (`theme`) | Aussehen & Lesen + Reader-Toolbar | `'system'` | `opennews_theme` *(v4 migriert `opennews_reader_theme: 'night'` → `'dark'`)* |
| 14 | **Schriftgröße (App & Reader)** (`textScale`) | Aussehen & Lesen + Reader-Toolbar | `'normal'` | `opennews_preferences.textScale` *(v4 migriert `opennews_font_size`)* |
| 15 | **Artikelschrift** (`fontFamily`) | Aussehen & Lesen + Reader-Toolbar | `'sans'` | `opennews_font_family` |
| 16 | **Kompaktmodus** (`compactMode`) | Aussehen & Lesen | `false` | `opennews_preferences.compactMode` *(v4 leitet aus `cards`/`hero`/`images` ab)* |
| 17 | **Zeitungsmodus** (`newspaperMode`) | Aussehen & Lesen + Reader-Toolbar | `false` | `opennews_newspaper_mode` |
| 18 | **Animationen & Haptik** (`motion`, `haptics`) | Aussehen & Lesen | `'system'`, `true` | `opennews_preferences.motion` / `haptics` |
| 19 | **Auto-Übersetzung (Android)** (`autoTranslate`) | Aussehen & Lesen *(Android)* | `false` | `opennews_auto_translate` |
| 20 | **KI (BYOK) & lokaler Reset** (`aiConfig`) | KI (optional) | Kein Key | `opennews_ai_config` |
| 21 | **Sicherung, Radio-Reset, Standards** | Daten & Datenschutz | — | `deviceBackup.ts` (bereinigt tote Felder) |
| 22 | **Eigene Endpunkte, Web-Key-Persistenz, Diagnose** | Entwickler-Optionen *(eingeklappt)* | Leer / aus | `opennews_ai_config.customEndpoint`, `opennews_tts_config.customEndpoint`, `opennews_persist_web_keys`, `opennews_diagnostics` |

## Bewusst entfernte Schalter & tote Felder (Schema v4)

- **Entfernte Protokoll-Schalter:** RSS/Atom, JSON Feed, Open Data und Podcasts sind immer aktiv (`opennews_formats` wird bei Migration v4 entfernt).
- **Entfernte Modul-Schalter (Feature Flags):** Radio, Clips, Tagesüberblick, Wochenrückblick, Cloud-TTS, Push-Monitor und Android Auto bleiben ohne Einzelschalter aktiv (`opennews_feature_flags` entfernt); Nutzer können den Medien-Tab bei Bedarf mit einem einzigen Schalter **Medien ausblenden** ausblenden.
- **Entfernte Dopplungen & wirkungslose Felder:** `accent`, `glass`, `corners`, `cards`, `hero`, `images`, `edition`, `sourcePresetApplied`, `opennews_reader_theme` und `opennews_font_size` wurden aus Preferences, CSS, Backups (`deviceBackup.ts`) und Speicher-Migration (`storageMigrations.ts`, Schema v4) entfernt bzw. sauber in `compactMode`, `theme` und `textScale` überführt.
- **Gebündelte KI-Einstiege:** Sichtbar sind nur **Zusammenfassen**, **Fragen** (im Reader) und **Wochenrückblick** (unter *Gespeichert*). Stilwahl, „Was bisher geschah“, Perspektivenvergleich und Transkript-Zusammenfassung liegen gemeinsam im eingeklappten Menü **Weitere KI-Werkzeuge** im Reader.

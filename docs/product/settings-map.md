# Einstellungs-Inventar (`docs/product/settings-map.md`)

Vollständige Bestandsaufnahme aller Einstellungen in OpenNews direkt aus dem Code (`src/components/Preferences.tsx`, `src/components/SettingsView.tsx`, `src/components/settings/*.tsx`, `src/components/DailyBriefingSettings.tsx`, `src/components/DiagnosticsSettings.tsx`, `src/hooks/*.ts`, `src/lib/preferences.ts`, `src/lib/featureFlags.ts`).

## Übersicht: Neue Ordnung

Die Einstellungen sind von häufig genutzten Alltagsoptionen bis zu seltenen technischen Details gegliedert. Technische, experimentelle und selten geänderte Optionen liegen in eingeklappten **Erweitert**-Bereichen, bleiben aber vollständig erreichbar und über die **Einstellungs-Suche** direkt auffindbar.

| Bereich (neu) | Interner Schlüssel | Zweck |
|---|---|---|
| **Inhalte** | `ProfilePage: 'content'` (Alias `'language'`/`'feed'`) | Land/Region, Inhaltssprachen, App-Sprache, Formate, Interessen, Startansicht, Bilder; eingeklappt *Erweitert*: Redaktionsprofil, Aufbewahrung, Feed-Protokolle |
| **Quellen** | `SettingsSectionTab: 'sources'` (ehem. `'feeds'`) | Abonnierte Quellen, Starterpakete, „Für dich“-Vorschläge, Abbestell-Hinweise, eigene Feeds, OPML, Volltext pro Quelle |
| **Audio & Sprache** | `SettingsSectionTab: 'audio'` (neu, ausgelagert aus `ai` & `reader`) | Vorlesen (Systemstimme standardmäßig), Hintergrundwiedergabe, Android Auto; eingeklappt *Erweitert*: Cloud-Stimmen & eigener TTS-Endpunkt |
| **Benachrichtigungen** | `SettingsSectionTab: 'notifications'` (ehem. `'app'`) | Hinweise ein/aus, nur Eilmeldungen, Themen, Ruhezeiten, Test-Hinweis, Android-Tagesbriefing |
| **Darstellung** | `ProfilePage: 'appearance'` | Design (System/Hell/Dunkel), App-Sprache, Akzentfarbe, Kartenstil, Textgröße, Animationen, Haptik |
| **Lesen** | `ProfilePage: 'reader'` | Schriftgröße, Schriftart, Lesethema, Zeitungsmodus, automatische Übersetzung (Android) |
| **KI (optional)** | `SettingsSectionTab: 'ai'` | Lokale Empfehlungen zurücksetzen, Zusammenfassungsstil, optional eigener KI-Anbieter; eingeklappt *Erweitert*: eigener Endpunkt & dauerhafte Web-Schlüssel |
| **Daten & Datenschutz** | `ProfilePage: 'privacy'` | Datenschutz-Hinweise, Sicherung exportieren/importieren, Radio-Nutzung löschen, Lern-Daten zurücksetzen |
| **Über** | `ProfilePage: 'about'` | Version, Build, Lizenz, Quellcode, Datenschutzerklärung, Impressum |
| **Erweitert** *(eingeklappt)* | `data-testid="settings-advanced-drawer"` | Empfohlene Standards, Optionale Module (Feature Flags), Feed-Protokolle (`formats`, ehem. `overview`), Diagnose & Fehlerprotokolle |

## Vollständige Einstellungs-Tabelle

| # | Einstellung | Bereich heute | Neuer Bereich | Wie oft sinnvoll | Standardwert | Für wen | Speicherort / Migration |
|---|---|---|---|---|---|---|---|
| 1 | **App-Sprache** (`language`) | Profil → Sprache & Darstellung | Inhalte & Darstellung | Einmalig / selten | `'system'` (Gerätesprache) | Alle | `opennews_preferences.language` (unverändert) |
| 2 | **Land / Region** (`region`) | Profil → Sprache | Inhalte | Einmalig / bei Umzug | Automatisch aus Sprache & Zeitzone | Alle | `opennews_preferences.region` (unverändert) |
| 3 | **Inhaltssprachen** (`contentLanguages`) | Profil → Sprache | Inhalte | Gelegentlich | Automatisch aus Land/App-Sprache | Mehrsprachige Nutzer | `opennews_preferences.contentLanguages` (unverändert) |
| 4 | **Bevorzugte Formate** (`preferredFormats`: Text, Audio, Video, Radio) | Profil → Sprache | Inhalte | Gelegentlich | `['text','audio','video','radio']` | Alle | `opennews_preferences.preferredFormats` (v3-Migration aus `formatPrefs`) |
| 5 | **Passende Quellen übernehmen** (Aktion) | Profil → Sprache | Inhalte | Nach Land-/Formatwechsel | — (Aktion) | Alle | Aktualisiert `opennews_sources` & `opennews_radio_favorites` |
| 6 | **Interessen / Themen** (`topics`) | Profil → Interessen | Inhalte (und Profil-Direktlink) | Gelegentlich | `[]` (alle Themen) | Alle | `opennews_preferences.topics` (unverändert) |
| 7 | **Ansicht beim Start** (`home`) | Einstellungen → Feed & Startseite | Inhalte | Einmalig | `'Heute'` | Alle | `opennews_preferences.home` (v3 normalisiert `'Alle'` → `'Neueste'`) |
| 8 | **Großen Aufmacher zeigen** (`hero`) | Einstellungen → Feed & Startseite | Inhalte | Selten | `true` | Vielleser | `opennews_preferences.hero` (unverändert) |
| 9 | **Vorschaubilder im Feed zeigen** (`images`) | Einstellungen → Feed & Startseite | Inhalte | Selten / Datensparer | `true` | Datensparer / Minimalisten | `opennews_preferences.images` (unverändert) |
| 10 | **Redaktionsprofil** (`edition`) | Einstellungen → Feed & Startseite | Inhalte → Erweitert | Selten | `'balanced'` | Fortgeschrittene | `opennews_preferences.edition` (unverändert) |
| 11 | **Feed-Beiträge aufbewahren** (`retention`) | Einstellungen → Feed & Startseite | Inhalte → Erweitert | Selten | `'4'` (4 Tage) | Fortgeschrittene | `opennews_preferences.retention` (v3 validiert Werte) |
| 12 | **Quellen-Abos & Starterpakete** | Profil → Quellen (`feeds`) | Quellen (`sources`) | Häufig | Aus Onboarding abgeleitet | Alle | `opennews_sources` (unverändert) |
| 13 | **Eigene Quelle & Web-Feed-Suche** | Profil → Quellen (`feeds`) | Quellen (`sources`) | Gelegentlich | Keine eigenen Feeds | Fortgeschrittene | `opennews_sources` (`isCustom: true`) |
| 14 | **OPML Import & Export** | Profil → Quellen (`feeds`) | Quellen (`sources`) | Bei Gerätewechsel | — (Aktion) | Umsteiger / Power-User | `opennews_sources` |
| 15 | **Volltext-Abruf pro Quelle** (`fullTextSourceIds`) | Quellen & Reader | Quellen (`sources`) & Reader | Pro Quelle (Opt-in) | `[]` (aus) | Vielleser | `opennews_preferences.fullTextSourceIds` (unverändert) |
| 16 | **Feed-Protokolle** (`rssAtom`, `jsonFeed`, `openData`, `podcasts`) | Einstellungen → Quellenoptionen (`overview`) | Erweitert → Feed-Formate (`formats`) & Inhalte → Erweitert | Sehr selten | `true` für alle 4 | Power-User | `opennews_format_prefs` (unverändert) |
| 17 | **Vorlesen: Anbieter & Systemstimme** (`ttsConfig.provider`) | Einstellungen → KI & Personalisierung (`ai`) | Audio & Sprache (`audio`) | Gelegentlich | `'system'` (Gerätestimme) | Audio-Nutzer | `opennews_tts_config` (unverändert) |
| 18 | **Vorlesen: Cloud-Stimme, Szenarien & API-Key** (`ttsConfig.scenarios`, `apiKey`) | Einstellungen → KI & Personalisierung (`ai`) | Audio & Sprache → Erweitert (`audio`) | Selten | Systemstimme, kein Key | Power-User mit eigenem Key | `opennews_tts_config` + `sessionStorage`/Keystore |
| 19 | **Vorlesen: Eigener TTS-HTTPS-Endpunkt** (`ttsConfig.customEndpoint`) | Einstellungen → KI & Personalisierung (`ai`) | Audio & Sprache → Erweitert (`audio`) | Sehr selten | `''` | Entwickler / Self-Hoster | `opennews_tts_config.customEndpoint` |
| 20 | **Hintergrundwiedergabe** (`backgroundPlayback`) | Einstellungen → Lesen (`reader`) | Audio & Sprache (`audio`) | Einmalig | `true` | Podcast-/Radio-Hörer | `opennews_bg_playback` (unverändert) |
| 21 | **Android Auto** (`mode`, `autoplayQueue`, `showLiveRadio`, `directFeedRefresh`, `wifiPrebuffer`, Sync) | Einstellungen → Lesen (`reader`) | Audio & Sprache (`audio`, nur Android) | Einmalig | `all_audio`, alle Schalter `true` | Android-Auto-Nutzer | `opennews_android_auto` (unverändert) |
| 22 | **Benachrichtigungen ein/aus** (`notifications.enabled`) | Einstellungen → Benachrichtigungen (`app`) | Benachrichtigungen (`notifications`) | Einmalig | `false` | Alle | `opennews_notifications.enabled` (unverändert) |
| 23 | **Nur Eilmeldungen** (`notifications.breakingOnly`) | Einstellungen → Benachrichtigungen (`app`) | Benachrichtigungen (`notifications`) | Gelegentlich | `false` | Alle | `opennews_notifications.breakingOnly` |
| 24 | **Benachrichtigungs-Themen** (`notifications.topics`) | Einstellungen → Benachrichtigungen (`app`) | Benachrichtigungen (`notifications`) | Gelegentlich | `[]` (alle Themen) | Alle | `opennews_notifications.topics` |
| 25 | **Zeitfenster / Ruhezeiten** (`notifications.from`, `until`) | Einstellungen → Benachrichtigungen (`app`) | Benachrichtigungen (`notifications`) | Einmalig | `'00:00'` – `'23:59'` | Alle | `opennews_notifications.from/until` |
| 26 | **Abrufintervall & Kanäle (Android)** (`intervalMinutes`) | Einstellungen → Benachrichtigungen (`app`) | Benachrichtigungen (`notifications`, nur Android) | Selten | `30` Min. | Android-Nutzer | `opennews_notifications.intervalMinutes` |
| 27 | **Test-Benachrichtigung** (Aktion) | Einstellungen → Benachrichtigungen (`app`) | Benachrichtigungen (`notifications`) | Beim Einrichten | — (Aktion) | Alle | — |
| 28 | **Tägliches Audio-Briefing (Android)** (`enabled`, `time`) | Einstellungen → Benachrichtigungen (`app`) | Benachrichtigungen (`notifications`, nur Android) | Einmalig | Aus, `'07:30'` | Android-Nutzer | `DailyBriefing` Plugin / Android SharedPreferences |
| 29 | **Design-Modus** (`theme`: System, Hell, Dunkel) | Einstellungen → Darstellung (`appearance`) | Darstellung (`appearance`) | Häufig | `'system'` | Alle | `opennews_theme` (unverändert) |
| 30 | **Akzentfarbe** (`accent`) | Einstellungen → Darstellung (`appearance`) | Darstellung (`appearance`) | Selten | `'system'` (Neutral) | Alle | `opennews_preferences.accent` |
| 31 | **Kartenstil** (`cards`: Ausgewogen / Kompakt) | Einstellungen → Darstellung (`appearance`) | Darstellung (`appearance`) | Einmalig | `'balanced'` | Vielleser | `opennews_preferences.cards` |
| 32 | **Textgröße der App** (`textScale`: S / M / L) | Einstellungen → Darstellung (`appearance`) | Darstellung (`appearance`) | Einmalig | `'normal'` (M) | Barrierefreiheit / Alle | `opennews_preferences.textScale` |
| 33 | **Animationen** (`motion`: System / Reduziert) | Einstellungen → Darstellung (`appearance`) | Darstellung (`appearance`) | Einmalig | `'system'` | Barrierefreiheit | `opennews_preferences.motion` |
| 33a | **Haptisches Feedback** (`haptics`) | Einstellungen → Darstellung (`appearance`) | Darstellung (`appearance`) | Einmalig | `true` (an) | Alle (besonders Android) | `opennews_preferences.haptics` |
| 34 | **Artikel-Schriftgröße** (`fontSize`: M / L / XL) | Einstellungen → Lesen (`reader`) | Lesen (`reader`) | Gelegentlich | `'normal'` (M) | Alle | `opennews_font_size` (unverändert) |
| 35 | **Artikel-Schriftart** (`fontFamily`: Sans / Serif) | Einstellungen → Lesen (`reader`) | Lesen (`reader`) | Einmalig | `'sans'` | Vielleser | `opennews_font_family` (unverändert) |
| 36 | **Lesethema** (`readerTheme`: Papier, Sepia, Nacht, App) | Einstellungen → Lesen (`reader`) | Lesen (`reader`) | Gelegentlich | `'paper'` | Vielleser | `opennews_reader_theme` (unverändert) |
| 37 | **Zeitungsmodus standardmäßig** (`newspaperMode`) | Einstellungen → Lesen (`reader`) | Lesen (`reader`) | Einmalig | `false` | Tablet-/Desktop-Leser | `opennews_newspaper_mode` (unverändert) |
| 38 | **Auto-Übersetzung (Android)** (`autoTranslate`) | Einstellungen → Lesen (`reader`) | Lesen (`reader`, nur Android) | Gelegentlich | `false` | Mehrsprachige Android-Nutzer | `opennews_auto_translate` (unverändert) |
| 39 | **Lokale Empfehlungen zurücksetzen** (Aktion) | Einstellungen → KI & Personalisierung (`ai`) | KI (optional) & Daten & Datenschutz | Selten | — (Aktion) | Alle | Setzt `opennews_profile`-Gewichte zurück |
| 40 | **Zusammenfassungsstil** (`aiConfig.summaryStyle`) | Einstellungen → KI & Personalisierung (`ai`) | KI (optional) (`ai`) | Gelegentlich | `'kurz'` | KI-Nutzer | `opennews_ai_config.summaryStyle` |
| 41 | **Eigener KI-Anbieter, Modell, API-Key & Auto-Zusammenfassung** (`aiConfig`) | Einstellungen → KI & Personalisierung (`ai`) | KI (optional) (`ai`, erst nach Opt-in sichtbar) | Einmalig / optional | Kein Key, `autoSummarize: false` | Optional (BYOK) | `opennews_ai_config` + `sessionStorage`/Keystore |
| 42 | **Eigener KI-HTTPS-Endpunkt** (`aiConfig.customEndpoint`) | Einstellungen → KI & Personalisierung (`ai`) | KI (optional) → Erweitert (`ai`) | Sehr selten | `''` | Entwickler / Self-Hoster | `opennews_ai_config.customEndpoint` |
| 43 | **Web-API-Schlüssel dauerhaft speichern** (`persistWebKeys`) | Einstellungen → KI & Personalisierung (`ai`, nur Web) | KI (optional) → Erweitert (`ai`, nur Web) | Sehr selten | `false` (nur Sitzung) | Web-Power-User | `opennews_persist_web_keys` (unverändert) |
| 44 | **Geräte-Sicherung exportieren & importieren** | Einstellungen → Datenschutz (`privacy`) | Daten & Datenschutz (`privacy`) | Bei Gerätewechsel | — (Aktion) | Alle | JSON/OPML v2 (`src/lib/deviceBackup.ts`) |
| 45 | **Radio-Nutzung löschen** | Einstellungen → Datenschutz (`privacy`) | Daten & Datenschutz (`privacy`) | Selten | — (Aktion) | Radio-Nutzer | `opennews_radio_play_counts` |
| 46 | **Empfohlene Standards wiederherstellen** (Aktion) | Einstellungen (oben) | Erweitert (`settings-advanced-drawer`) | Sehr selten | — (Aktion) | Alle | Setzt `opennews_preferences`, Theme & Reader zurück |
| 47 | **Optionale Module / Feature Flags** (`dailyBriefing`, `liveRadio`, `clips`, `weeklyReview`, `cloudTts`, `pushMonitor`, `androidAuto`) | Einstellungen → Benachrichtigungen (`app`) | Erweitert (`settings-advanced-drawer`) | Sehr selten | Alle `true` | Power-User / Tester | `opennews_feature_flags` (unverändert) |
| 48 | **Diagnose & Fehlerprotokolle** (`diagnosticsEnabled`, Export, freiwillige Berichte) | Einstellungen → Datenschutz (`privacy`) | Erweitert (`settings-advanced-drawer`) | Nur bei Fehlern | `false` (aus) | Fehlersuche / Entwickler | `opennews_diagnostics`, `opennews_diagnostics_reports` |
| 49 | **Als App installieren (PWA)** | Einstellungen (unten, nur Web) | Einstellungen (unten, nur wenn installierbar) | Einmalig | — (nur wenn Browser-Prompt aktiv) | Web-Nutzer | — |
| 50 | **Über OpenNews** (Version, Build, Lizenz, Quellcode, Datenschutz, Impressum) | Einstellungen → Über (`about`) | Über (`about`) | Bei Bedarf | — (Info) | Alle | `/version.json` / Build-Konstanten |

## Zusammenlegungen, Vereinfachungen & Begründungen

1. **`Feed & Startseite` + `Sprache` + `Interessen` → `Inhalte`**: Bisher waren Land/Sprachen (`language`), Themen (`topics`) und Startansicht/Bilder (`feed`) auf drei verschiedene Seiten verteilt. Sie gehören inhaltlich zusammen; `Profil → Sprache` und `Profil → Themen` bleiben als direkte Kurzeinstiege funktionsfähig.
2. **Doppelter „Vorlesen“-Link in `Lesen` entfernt**: Bisher zeigte `Lesen` ganz unten einen Link „Vorlesen“, der unerwartet in den KI-Bereich sprang. Jetzt hat **Audio & Sprache** einen eigenen, klaren Bereich mit Vorlesen, Hintergrundwiedergabe und Android Auto.
3. **`Optionale Module` (Feature Flags) aus `Benachrichtigungen` ausgelagert**: Experimentelle Funktionsschalter haben nichts mit Benachrichtigungen zu tun und liegen nun eingeklappt unter **Erweitert**.
4. **`Diagnose` aus `Datenschutz` ausgelagert**: Technische Fehlerprotokolle liegen nun eingeklappt unter **Erweitert** und sind über die Einstellungs-Suche sofort auffindbar.
5. **Technische Protokoll- und Endpunkt-Optionen eingeklappt**: `RSS/Atom`, `JSON Feed`, `Open Data`, `Podcasts`, `Redaktionsprofil`, `Aufbewahrungsdauer`, eigene KI-/TTS-Endpunkte sowie dauerhafte Browser-API-Schlüssel sind hinter **Erweitert** verstaut, sodass Alltags-Nutzer nicht mit Fachbegriffen konfrontiert werden.
6. **Abgeleitete Standards statt unnötiger Pflichtschalter**: `region`, `contentLanguages`, `preferredFormats`, `language: 'system'`, `theme: 'system'`, `motion: 'system'` und `tts.provider: 'system'` leiten sich automatisch aus Gerät und Nutzung ab. Die älteren Felder `glass` und `corners` bleiben für bestehende Backups und gespeicherte Profile kompatibel, erhalten aber weiterhin keine überflüssige Oberfläche.

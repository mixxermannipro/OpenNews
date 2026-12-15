# Apple HIG & Liquid Glass Checkliste (OpenNews)

Recherchestand: **2026-12-08**
Quellen:
- [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/) (Motion, Materials, Tab Bars, Sheets, Toolbars, Layout, Typography, Accessibility, Playing Haptics)
- [Apple Technology Overview: Liquid Glass](https://developer.apple.com/documentation/TechnologyOverviews/liquid-glass)

Grundsatz für OpenNews (Issue #241): **Kein Redesign.** Layout, Farbpalette, Typografie und Informationsarchitektur bleiben unverändert. Alle Anpassungen betreffen ausschließlich Bewegungsqualität, Materialkonsistenz (dezentes Liquid Glass), Tast-/Tipprückmeldung, Barrierefreiheit und Haptik.

## Checkliste (Regel-Audit)

| Bereich | HIG-Regel | Gilt für OpenNews | Datei(en) | Status |
|---|---|---|---|---|
| **Motion** | Einheitliche Bewegungs-Tokens (Dauer, Feder-Easing, Verzögerung) für alle Übergänge statt verstreuter Einzelwerte | ja | `src/styles/tokens.css`, `src/styles/motion.css` | umgesetzt |
| **Motion** | Kein `transition: all` / `transition-all`; ausschließlich GPU-freundliche Eigenschaften (`transform`, `opacity`, ggf. `filter`) animieren | ja | `src/styles/*.css`, `src/components/media/ClipsFeed.tsx`, `src/components/media/MediaPlayer.tsx`, `src/components/saved/SavedView.tsx`, `src/components/media/AudioBriefing.tsx`, `src/components/reader/ArticleReaderModal.tsx` | umgesetzt |
| **Motion** | Kontinuierliches Öffnen **und** Schließen von Sheets, Dialogen und dem Artikel-Leser mit symmetrischem Ein- und Austritt | ja | `src/styles/motion.css`, `src/styles/overlays.css`, `src/components/reader/ArticleReaderModal.tsx`, `src/components/reader/ReaderToolbar.tsx`, `src/components/shell/AppOverlays.tsx`, `src/components/shell/ViewStatus.tsx` | umgesetzt |
| **Motion** | View Transitions API optional für ruhige Ansichtsübergänge nutzen, wenn der Browser sie kennt (sauberer Fallback ohne) | ja | `src/lib/ui/viewTransition.ts`, `src/styles/motion.css`, `src/hooks/useAppNavigation.ts` | umgesetzt |
| **Motion** | Taktiles Drücken-Feedback (leichtes Skalieren + dezentes Aufhellen) auf allen tappbaren Bedienelementen | ja | `src/styles/controls.css`, `src/styles/cards.css`, `src/components/home/ArticleCards.tsx`, `src/components/media/MiniAudioPlayer.tsx`, `src/components/media/AudioBriefing.tsx` | umgesetzt |
| **Motion** | `prefers-reduced-motion: reduce` und App-Schalter `data-motion="reduced"` ersetzen räumliche/skalierende/federnde Animationen durch sofortige Zustandswechsel bzw. sanfte Einblendungen ohne Überschwinger | ja | `src/styles/accessibility.css`, `src/lib/ui/dockScrub.ts`, `src/lib/ui/viewTransition.ts`, `src/components/reader/ArticleReaderModal.tsx` | umgesetzt |
| **Materials / Liquid Glass** | Liquid Glass ausschließlich auf schwebenden Navigations- und Steuerungsebenen (Kopfzeile, Dock, Mini-Player, Leser-Toolbar, Aktionsleisten, Toast) — nicht auf Inhalts-Karten oder Listen | ja | `src/styles/shell.css`, `src/styles/reader.css`, `src/styles/media.css`, `src/styles/overlays.css`, `src/components/reader/ReaderAudioBar.tsx`, `src/components/media/MiniAudioPlayer.tsx` | umgesetzt |
| **Materials / Liquid Glass** | Einheitliche Material-Tokens (Blur, Sättigung, Haarlinien-Kante, Reflexion, Schatten) konsistent in Hell und Dunkel | ja | `src/styles/tokens.css` | umgesetzt |
| **Materials / Liquid Glass** | `prefers-reduced-transparency: reduce` schaltet alle Glasflächen auf deckende, kontrastreiche Oberflächen zurück | ja | `src/styles/accessibility.css` | umgesetzt |
| **Materials / Liquid Glass** | Bestehender Schalter `data-glass="off"` (sowie `data-glass="clear"`) wirkt konsistent auf alle Glasflächen inkl. Mini-Player, Audio-Leiste und Toast | ja | `src/styles/*.css`, `src/components/reader/ReaderAudioBar.tsx` | umgesetzt |
| **Tab Bars** | Kompakte, schwebende Tab-Leiste mit mindestens 44×44 pt pro Tab-Ziel, klarem Aktiv-Zustand und Respekt für Home-Indikator / Android-Gestenleiste | ja | `src/styles/shell.css`, `src/components/shell/MobileDock.tsx` | umgesetzt |
| **Tab Bars** | Wisch-Geste (Dock-Scrubbing) der Navigationsleiste inkl. Liquid-Glass-Inhaltsübergang in Wischrichtung (nur `transform`/`opacity`, max. 280 ms, bei reduzierter Bewegung sofort) – Issue #280 | ja | `src/components/shell/MobileDock.tsx`, `src/lib/ui/dockScrub.ts`, `src/lib/ui/tabTransition.ts`, `src/hooks/useAppNavigation.ts`, `src/styles/motion.css` | umgesetzt |
| **Sheets & Dialogs** | Modal-Sheets mit passendem Backdrop-Fade, sicherer Tastatur-/Escape-Steuerung, Fokus-Rückkehr und Safe-Area-Abständen | ja | `src/components/reader/ArticleReaderModal.tsx`, `src/components/reader/ReaderSummaryDialog.tsx`, `src/components/shell/AppOverlays.tsx` | umgesetzt |
| **Toolbars** | Leser-Toolbar und Aktionsleiste nutzen konsistentes Glasmaterial, mindestens 44×44 pt Bedienelemente und weiche Popover-Übergänge | ja | `src/components/reader/ReaderToolbar.tsx`, `src/components/reader/ReaderAudioBar.tsx`, `src/styles/reader.css` | umgesetzt |
| **Layout & Hit Targets** | Mindestens 44×44 pt (44×44 CSS-px) Tippfläche für alle interaktiven Bedienelemente (Kopfzeile, Kartenaktionen, Mini-Player, Gewichtsregler, Filter-Pills) | ja | `src/components/shell/DesktopHeader.tsx`, `src/components/media/MiniAudioPlayer.tsx`, `src/components/media/AudioBriefing.tsx`, `src/components/home/ArticleActions.tsx`, `src/components/saved/SavedAlgorithmTab.tsx`, `src/components/media/ClipsFeed.tsx`, `src/styles/controls.css` | umgesetzt |
| **Safe Areas** | Konsequente Berücksichtigung von `env(safe-area-inset-top/right/bottom/left)` an Kopfzeile, Dock, Mini-Player, Toast und Reader-Sheet (Notch, Home-Indikator, Android-Gestenleiste) | ja | `src/styles/shell.css`, `src/styles/reader.css`, `src/styles/media.css`, `src/styles/overlays.css`, `src/components/reader/ArticleReaderModal.tsx` | umgesetzt |
| **Typography / Dynamic Type** | Skalierbare `rem`-Typografie (`[data-scale="small"|"normal"|"large"]`) ohne Abschneiden; lesbare Kontraste (WCAG AA) in Hell, Dunkel und allen Reader-Themen | ja | `src/styles/base.css`, `src/components/settings/Preferences.tsx` | umgesetzt |
| **Haptics** | Dezentes, zweckgebundenes Haptik-Feedback bei Umschaltern, Speichern/Lesezeichen/Gefällt-mir und Tab-Wechseln über native Android-Capacitor-Bridge (`HapticFeedbackConstants`) mit Web-Fallback | ja | `src/lib/platform/haptics.ts`, `native/android/OpenNewsHaptics.java`, `native/android/MainActivity.java`, `src/hooks/useUserCollections.ts`, `src/components/settings/AppearanceSection.tsx`, `src/components/home/HomeView.tsx`, `src/components/home/SwipeableArticleCard.tsx`, `src/components/reader/ArticleReaderModal.tsx` | umgesetzt |
| **Haptics** | Haptik vollständig durch Nutzende in den Darstellungs-Einstellungen abschaltbar (`preferences.haptics`) sowie automatisch unterdrückt bei reduzierter Bewegung | ja | `src/lib/storage/preferences.ts`, `src/hooks/usePreferences.ts`, `src/components/settings/AppearanceSection.tsx`, `src/lib/i18n/settingsCopy.ts`, `src/lib/search/settingsSearch.ts` | umgesetzt |
| **iOS Native APIs** | SwiftUI / UIKit `glassEffect(_:in:)` & Core Haptics (AHAP) | nein (OpenNews ist eine Web-/PWA- & Android-Capacitor-App) | — | nicht zutreffend |

## Manuelle Accessibility-Prüfung

- Automatische axe-Checks: `e2e/accessibility.spec.ts` (Heute, Reader, Medien, Einstellungen; 390 px, 320 px dunkel + große Schrift).
- Manuelle Screenreader-/Tastatur-Checkliste: [`accessibility-checklist.md`](accessibility-checklist.md) — ein grüner Automatismus ersetzt keinen TalkBack-/VoiceOver-Test auf dem Gerät.

## Hinweise zur Umsetzung

- **Keine neuen Laufzeit-Abhängigkeiten:** Alle Animationen, View Transitions und Liquid-Glass-Flächen nutzen natives CSS und Browser-/Capacitor-APIs (Web-Bundle bleibt innerhalb des 210-KiB-Initial-JS-Budgets). Für die Komponententests kommen ausschließlich Dev-Abhängigkeiten (`vitest`, Testing Library, `happy-dom`) hinzu.
- **Android-Haptik ohne Zusatzberechtigung:** `OpenNewsHaptics.java` nutzt `View.performHapticFeedback(...)` mit Android `HapticFeedbackConstants` (`CLOCK_TICK`, `CONTEXT_CLICK`, `CONFIRM`, `REJECT`) statt direktem Vibrator-Zugriff. Dadurch werden die globalen Haptik-Einstellungen von Android automatisch respektiert und es wird keine zusätzliche `VIBRATE`-Berechtigung benötigt.
- **Keine Änderung der Datenübertragung:** Alle neuen Einstellungen (`preferences.haptics`) bleiben ausschließlich lokal in `localStorage`.

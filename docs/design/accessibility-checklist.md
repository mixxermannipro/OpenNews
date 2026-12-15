# Accessibility-Checkliste (manuell)

Automatisierte Checks (`e2e/accessibility.spec.ts` mit axe) finden nur einen
Teil der Probleme. Diese Liste ist der manuelle Rest — sie ersetzt keinen
Screenreader-Test, sondern führt ihn.

## Setup

- [ ] Gerät/Emulator mit TalkBack (Android) oder VoiceOver (iOS/simulator)
- [ ] Ansicht: 320–390 px Breite, große Schrift (App-Einstellung „Groß“)
- [ ] Hell- und Dunkelmodus, reduzierte Bewegung an und aus

## Tastatur (ohne Maus/Touch)

- [ ] Alle Tabs (Heute, Entdecken, Medien, Profil) nur mit Tab/Shift+Tab + Enter erreichbar
- [ ] Dock nach unten scrollen (versteckt) → Tab bis zum Dock: Dock wird sichtbar, sobald ein Button Fokus hat
- [ ] Reader: ←/→ oder j/k blättern, Esc schließt, Fokus kehrt zum Opener zurück
- [ ] Keine fokussierten Elemente ohne sichtbaren Fokusrahmen

## Screenreader (TalkBack/VoiceOver)

- [ ] Dock versteckt scrollen → Navigation ansagen lassen: Buttons werden vorgelesen (nicht „ausgegraut“ übersprungen)
- [ ] Jede Ansicht (Heute, Reader, Medien, Einstellungen) hat eine klare Überschrift als Einstieg
- [ ] Artikelkarten: Titel, Quelle und Aktionen werden als zusammengehörige Elemente vorgelesen
- [ ] Ladezustände („Stand …“) und Fehler (Quelle nicht erreichbar) werden angesagt, nicht nur angezeigt
- [ ] Mini-Player: Play/Pause, Vor/Zurück, Geschwindigkeit und Schließen sind benannt und erreichbar; bei 320 px wird nichts abgeschnitten

## Sichtprüfung

- [ ] 200 % Zoom / große Schrift: keine Überlappungen, Dock-Labels bleiben lesbar
- [ ] Mini-Player gegen Dock und Inhalt: mit ausgeklappter Warteschlange verdeckt er das Listenende nicht (Inhalt lässt sich vollständig hochscrollen)
- [ ] Reduzierte Bewegung: Dock/Mini-Player erscheinen ohne Spring-Animation, nichts bleibt unsichtbar an seiner Position stehen
- [ ] Dunkelmodus: Kontraste von Text, Icons und Fokusrahmen ausreichend

## Ergebnis

Datum, Gerät, Screenreader und Befunde hier festhalten oder als Issue verlinken.

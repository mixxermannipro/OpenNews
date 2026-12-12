# iOS für OpenNews – Entscheidungsregel, Wege ohne Mac, Kosten

> **Recherche-Stand: 2026-12-12 (Issue #278).** Dieses Dokument ist eine Entscheidungshilfe, kein Bauauftrag. Es wurde nichts an der iOS-Umsetzung geändert und keine iOS-App angefangen.

## Die Entscheidungsregel (verbindlich)

**iOS wird erst angegangen, wenn Tapwing UND OpenNews auf Android nach dem öffentlichen Play-Store-Release gut laufen** – also wenn die öffentliche Play-Seite live ist und über einen längeren Zeitraum echte Downloads und aktive Nutzer zeigt, ohne dass Android durch Dauerfehler oder Support blockiert ist.

Vorher gilt:

- **Kein Geld:** kein Apple Developer Program (99 US-Dollar pro Jahr), keine gemieteten Macs, kein Mac-Kauf.
- **Kein Bau:** keine iOS-App anfangen, die man nicht fertigstellen und veröffentlichen kann. Das halbfertige `ios/`-Projekt wird nicht ins Repo gelegt.
- **Keine Versprechen:** Niemandem wird „iOS kommt bald“ versprochen. Nach außen bleibt ehrlich: iOS läuft über die Web-App/PWA, eine native iOS-App ist nicht verfügbar (siehe [iOS-Widget-Hinweis](ios-widget.md)).

Der Grund ist schlicht: Android läuft noch in der Testphase. Solange nicht bewiesen ist, dass die Android-App nach dem Play-Release genutzt wird, wäre Geld für Apple, Mac oder Cloud-Macs eine Wette ohne Datenbasis.

## Ausgangslage heute (ehrlich)

- Es gibt **kein MacBook und keinen Mac** im Setup. Xcode – Apples Werkzeug, um iOS-Apps zu bauen – läuft nur auf macOS.
- Das **Apple Developer Program** (99 US-Dollar/Jahr) ist **nicht** abgeschlossen. Ohne es kann keine App regulär in den App Store und nicht per TestFlight an Tester verteilt werden.
- Im Repo liegt nur Vorbereitung: Das npm-Paket `@capacitor/ios` ist installiert, ein erzeugtes `ios/`-Projekt existiert nicht, und unter `native/ios/` liegen ungeprüfte Entwurfsdateien (Widget, Scene-Delegate). Auf iOS läuft heute die **Web-App als PWA** (Homescreen-Installation) – das ist der ehrliche iOS-Weg, bis die Regel oben erfüllt ist.
- Das GitHub-Repository ist **öffentlich**. Das ist für die untenstehenden Cloud-Build-Preise relevant (GitHub stellt Standard-macOS-Runner für öffentliche Repos kostenlos bereit).

## Wege ohne eigenen Mac – was geht, was nicht

Ein Mac ist zum *Bauen* nicht zwingend nötig, wenn eine fremde Maschine baut. Zum *Gerätetest auf einem echten iPhone* braucht es dagegen entweder eine verteilbare Testversion (TestFlight, s. u.) oder einen lokalen Mac – das ist der eigentliche Engpass, nicht der Build.

| Weg | Kosten (Stand Dez. 2026) | Was geht | Grenzen |
|---|---|---|---|
| **GitHub Actions (macOS-Runner)** | Standard-Runner für **öffentliche** Repos: **0 $**. Privat wären es ca. 0,062 $/Minute. | iOS-Builds und Simulator-Tests in CI bauen; mit Abo und App-Store-Connect-Schlüssel auch signierte Builds hochladen. | Kein Xcode-Fenster zum Klicken: Projekt, Icons und Targets müssen skriptgesteuert eingerichtet werden (mehr Aufwand). Kein lokales Gerätetesten aus der CI heraus. |
| **Codemagic** | Frei: 500 Mac-mini-M2-Minuten/Monat. Danach 0,095 $/Minute (≈ 5,70 $/Stunde). | Wie GitHub Actions, mit fertiger iOS-Build-Umgebung. | Ohne Abo nur unsignierte/Simulator-Builds sinnvoll; Kontingent reicht für gelegentliche Builds, nicht für Dauerläufe. |
| **Xcode Cloud** (Apple) | 25 Rechenstunden/Monat sind im Developer Program enthalten; darüber 49,99 $/Monat für 100 Stunden. | Bauen direkt bei Apple, eng mit App Store Connect verzahnt. | Setzt das **bezahlte** Developer Program voraus – ohne Abo kein Weg. |
| **Gemieteter Mac** (z. B. MacStadium) | Dedizierter Mac mini ab ca. 109 $/**Monat**. | Echter Mac rund um die Uhr, inklusive lokalem Xcode. | Für gelegentliche Builds viel zu teuer (Monatsmiete frisst den Jahres-Abo-Preis). Nur sinnvoll, wenn fast täglich gebaut wird. |
| **Geliehener/gemieteter Mac im Haushalt oder Freundeskreis** | 0 €, wenn vorhanden. | Einziger Weg, ohne Kauf ein echtes iPhone lokal zu testen (Free-Provisioning, s. u.). | Abhängig von fremder Verfügbarkeit; kein Dauerzustand für Releases. |
| **Mac mini kaufen** (kein MacBook nötig) | Einmalig grob 700–900 € (M4 mini, je nach Speicher und Händler; Listenpreis zuletzt gestiegen, Angebote darunter). | Alles lokal: Xcode, Gerätetest, Widget-Entwicklung. | Einmalige Anschaffung – genau das, was die Entscheidungsregel bis Android-Beweis verbietet. |

Fazit zum Mac: **Bauen geht ohne eigenen Mac.** Veröffentlichen und auf dem eigenen iPhone per TestFlight testen geht mit Abo ebenfalls aus der Cloud. Unbequem wird es nur bei der ersten Projekteinrichtung (kein grafisches Xcode) und beim Entwickeln des Widgets – dafür bräuchte es entweder viel Skript-Arbeit oder einen geliehenen/kauften Mac.

## Was ohne die 99 $ geht – und was nicht

Apple bietet ein kostenloses Konto mit „Personal Team“. Damit lassen sich Apps nur für sich selbst signieren, mit harten Grenzen:

- **Eigenes iPhone testen: geht, aber nur mit Ablaufdatum.** Maximal 3 Geräte, 10 App-IDs und 3 installierte Apps – **alles nach 7 Tagen abgelaufen**, dann muss neu installiert werden. Dafür braucht es einen Mac mit Xcode (oder einen geliehenen). Für „mal eben selbst ausprobieren“ brauchbar, als Produktweg unbrauchbar.
- **Wenige Tester: praktisch nein.** TestFlight (das offizielle Beta-System, bis zu 10.000 externe Tester, Builds 90 Tage gültig) ist Teil des bezahlten Programms. Umwege über Sideloading (z. B. AltStore mit der eigenen Apple-ID) gelten nur für das eigene Gerät bzw. wenige eigene Zugänge, laufen nach 7 Tagen ab und sind für fremde Nutzer kein verlässlicher Verteilungsweg.
- **App Store: nein.** Ohne Developer Program gibt es keine Veröffentlichung, keine Zertifikate für den Store, kein Push mit APNs-Produktivschlüssel und keinen Zugriff auf App Store Connect. Die 99 $ fallen auch in der EU an (Ermäßigungen gibt es nur für Bildung/gemeinnützige Organisationen mit Nachweis, nicht für dieses Projekt).

| Fähigkeit | Ohne Abo (Personal Team) | Mit Developer Program (99 $/Jahr) |
|---|---|---|
| Simulator-Builds in CI testen | Ja | Ja |
| Eigenes iPhone testen | Ja, aber 7-Tage-Ablauf, max. 3 Geräte | Ja, Profil 1 Jahr gültig |
| TestFlight an Tester geben | Nein | Ja (bis 10.000 externe Tester) |
| App Store veröffentlichen | Nein | Ja |
| Push-Nachrichten (APNs) produktiv | Nein | Ja |
| iOS-Homescreen-Widget an Nutzer liefern | Nur in der 7-Tage-Testversion | Ja, im Store-Build |

## Was das erste Jahr kostet, wenn die Entscheidung fällt

Wer die Regel erfüllt und startet, braucht **keinen Mac-Kauf**, wenn Cloud-Builds reichen:

| Posten | Jahr 1 |
|---|---|
| Apple Developer Program | **99 US-Dollar** (≈ 90 €) pro Jahr, danach jährlich zu verlängern – ohne Verlängerung werden Store-Apps entfernt |
| Cloud-Builds (GitHub Actions, öffentliches Repo) | **0 $** (Standard-Runner); Xcode-Cloud-Stunden sind 25/Monat inklusive, Mehrverbrauch nur bei sehr vielen Builds |
| Optionale Alternative Codemagic | 0 € im Free-Kontingent (500 Min./Monat), sonst ≈ 5,70 $/Build-Stunde |
| Mac-Kauf (optional) | **0 €** im Cloud-Weg; nur nötig, wenn Widget-Feinschliff oder tägliches Gerätetesten es erfordert (dann einmalig grob 700–900 € für einen Mac mini) |
| **Summe (Cloud-Weg)** | **≈ 99 $ im ersten Jahr**, laufend ≈ 99 $/Jahr |

Nicht eingepreist sind Arbeitszeit und ein allenfalls nötiger zweiter Blick auf den Play-Store-Ablauf (Apple-Review, Screenshots, Datenschutzangaben im App Store Connect – alles kostenlos, aber zeitraubend).

## Der erste Schritt, sobald die Entscheidung fällt

1. **Go/No-Go prüfen:** Öffentliche Play-Seite live und Tapwing + OpenNews laufen auf Android gut (Downloads/aktive Nutzer über Wochen)? Wenn nein: weiter warten, dieses Dokument bleibt.
2. **Developer Program abschließen:** Als Einzelperson registrieren (99 $/Jahr, Apple-ID, Zahlung). Das ist der erste Geldausgabepunkt – erst jetzt.
3. **Machbarkeitsprobe in CI:** GitHub-Actions-macOS-Build mit `npx cap add ios` + `cap sync`, Simulator-Build grün. Noch nichts veröffentlichen.
4. **TestFlight aufs eigene iPhone:** Signierten Build per CI/App Store Connect hochladen, auf dem eigenen Gerät testen (Widget, Reader, Safe Areas, Offline).
5. **Erst dann** App-Store-Eintrag vorbereiten (Name, Beschreibung, Screenshots, Datenschutzangaben, Review-Einreichung) und die Entwürfe unter `native/ios/` gegen die echte Xcode-Version prüfen.

Vor Schritt 2 wird nichts gekauft und nichts gebaut. Die Web-App/PWA bleibt bis dahin der iOS-Zugang.

## Quellen (abgerufen 2026-12-12)

- Apple Developer Program – Preis und Leistungen: https://developer.apple.com/programs/
- Kostenloses Konto / Personal Team und seine Grenzen (Apple-Hilfe): https://developer.apple.com/help/account/basics/about-your-developer-account
- TestFlight (nur mit Programm, 10.000 externe Tester): https://developer.apple.com/testflight/
- Xcode Cloud und 25 enthaltene Rechenstunden: https://developer.apple.com/xcode-cloud/
- GitHub-Hosted Runners (Standard-Runner für öffentliche Repos kostenlos): https://docs.github.com/en/actions/concepts/runners/github-hosted-runners
- Codemagic-Preise (500 freie Mac-minuten, dann 0,095 $/Minute): https://codemagic.io/pricing
- MacStadium-Preise (dedizierter Mac ab ca. 109 $/Monat): https://macstadium.com/pricing

Preise und Regeln kann Apple jederzeit ändern – vor einem Start die aktuell verlinkten Apple-Seiten erneut prüfen.

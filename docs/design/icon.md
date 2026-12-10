# OpenNews App-Symbol (Dunkel, Hell & Dynamisch)

Dieses Dokument beschreibt Design, Farbwerte, Plattformgrenzen und die deterministische Erzeugung des **OpenNews-App-Symbols** über Vektorquellen (`assets/icon/`).

## 1. Farbwerte & Gestaltung

Das Symbol basiert auf dem gefalteten Zeitungs-„**N**“ als eigenständige Vektorzeichnung und verzichtet vollständig auf die frühere rein schwarze Kachel (`#020204`):

| Variante | Kachelfarbe | Vordergrund / Glyphe | Einsatzbereich |
| --- | --- | --- | --- |
| **Dark (Standard)** | `#2A2A2A` | Hellgrau/Weiß (`#C9D1DC` – `#FFFFFF`, Akzentlinien `#6B7482`) | Android-Standardkachel, PWA Dark, Apple-Touch-Icon, iOS `dark` |
| **Light** | `#F6F5F2` | Dunkles Schiefergrau (`#1D222C` – `#3F4859`, Linien `#DCE1E8`) | Browser-Favicon (Hellmodus), iOS `any` (`light`) |
| **Monochrome** | System-Hintergrund | `#FFFFFF` mit getrennten Origami-Faltspalten | Android 13+ `<monochrome>` (Themed Icons / Material You) |
| **Tinted (iOS 18+)** | `#2A2A2A` | Neutral abgestufte Grauskala | iOS 18 `AppIcon.appiconset` (`tinted`) |

Der Neutralgrau-Ton **`#2A2A2A`** liegt exakt im Bereich moderner Dunkelmodus-Kacheln (`#282828` bis `#2B2B2B`) ohne Farbverlauf, sodass sich OpenNews harmonisch zwischen System- und Standard-Apps einreiht.

![OpenNews Symbol-Vorschau: Dark, Light, Maskable 80%, Android Rund & Material You Themed](images/icon-preview-sheet.png)

## 2. Einheitliche Vektorquelle & Reproduzierbarkeit

Alle Varianten werden ohne externe Systemabhängigkeiten (kein ImageMagick erforderlich) deterministisch in reinem Node.js über [`scripts/generate-icons.mjs`](../../scripts/generate-icons.mjs) erzeugt:

- **Vektorquellen (`assets/icon/`):** `source.svg`, `light.svg`, `foreground.svg`, `monochrome.svg`, `tinted.svg`
- **Web / PWA (`public/` & `apps/website/public/`):**
  - Adaptives Browser-Favicon (`public/icon.svg`, `apps/website/public/favicon.svg`) mit `@media (prefers-color-scheme: dark)`
  - Duales `<meta name="theme-color">` in [`index.html`](../../index.html) (`#f6f5f2` bei Hellmodus, `#2a2a2a` bei Dunkelmodus)
  - Manifest-Symbole mit getrennten Einträgen für `purpose: 'any'` (`192x192`, `512x512`) und `purpose: 'maskable'` (`512x512`, 80-%-Schutzzone)
- **Android (`native/android/icon-res/`):**
  - Adaptive VectorDrawables (`drawable/ic_launcher_background.xml` in `#2A2A2A`, `ic_launcher_foreground.xml`, `ic_launcher_monochrome.xml`) und Deskriptoren (`mipmap-anydpi-v26/ic_launcher.xml`, `ic_launcher_round.xml`) mit `0.72`-Skalierung innerhalb des `66dp`-Kreis-Safe-Zones
  - Vollständige Legacy-Mipmaps (`mdpi` bis `xxxhdpi`) für `ic_launcher.png`, `ic_launcher_round.png` und `ic_launcher_foreground.png`
  - [`native/android/sync-icons.sh`](../../native/android/sync-icons.sh) kopiert diese Ressourcen direkt in `android/app/src/main/res/` und entfernt ein verbliebenes `drawable-v24/` (altes Capacitor-Standard-Logo), das beim Resource-Merge sonst das OpenNews-Vordergrund-Icon verdrängen würde
- **iOS 18+ (`native/ios/AppIcon.appiconset/`):**
  - `Contents.json` mit `1024x1024`-Varianten für `any` (`light`), `dark` (`#2A2A2A`) und `tinted`

Neu erzeugen:

```sh
npm run icons:generate
```

## 3. Ehrliche Plattformgrenzen (Android vs. iOS vs. Web)

- **Web / Browser & iOS 18+:** Das Browser-Favicon (`icon.svg`), `theme-color` sowie `AppIcon.appiconset` (`any` / `dark` / `tinted`) wechseln direkt und automatisch zwischen Hell- und Dunkelmodus.
- **Android / Honor MagicOS:** Android-Launcher laden App-Symbole standardmäßig **ohne** `night`-Konfiguration (keine automatische Umschaltung über `-night`-Ressourcenordner beim Dunkelmodus-Wechsel). Die dynamische Anpassung auf Android greift ausschließlich über die **Monochrom-Ebene** (`<monochrome>`, Android 13+ *Symbolthemen* / *Themed Icons*). Launcher ohne eigene Themed-Icon-Unterstützung nutzen die Standardkachel (`#2A2A2A`), deren neutralgrauer Ton auch im Hellmodus stimmig neben anderen Kacheln bleibt.

## 4. Kurze Gegenprüfung auf dem Zielgerät (max. 5 Minuten)

1. Debug-APK aus dem PR-Build oder lokal installieren und im Launcher im **Dunkelmodus** prüfen, ob die Kachel (`#2A2A2A`) optisch mit System- und Google-Apps übereinstimmt (keine rein schwarze Kachel).
2. In den Android-Darstellungs-/Hintergrund-Einstellungen **Symbolthemen / Themed Icons** aktivieren (falls vom Launcher/MagicOS angeboten) und im Hell- sowie Dunkelmodus prüfen, dass das gefaltete `N` sauber eingefärbt wird.
3. Im Smartphone- oder Desktop-Browser `https://opennews-app.pages.dev/app/` einmal im Hell- und einmal im Dunkelmodus öffnen: Tab-Favicon (`icon.svg`) und Statusleistenfarbe (`theme-color`) wechseln automatisch mit.

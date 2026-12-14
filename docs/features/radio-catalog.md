# Radio-Katalog

`src/lib/audio/radioCatalog.ts` ist die einzige Quelle für die 72 HTTPS-Radiosender. Jeder Eintrag hat `popularityRank` (1 = meistgehört) und optionale `aliases` für die Suche (z. B. „arabella münchen“).

## Rangfolge & Quellen (Stand 2026)

| Markt | Reichweitenstudie |
| --- | --- |
| DE | ma Audio 2026 II / RMS |
| AT | Radiotest 2026_2 |
| CH | Mediapulse 1/2026 |
| UK | RAJAR Q3 2026 |
| FR | Médiamétrie 2026 |
| ES | EGM 2ª Ola 2026 |
| IT | Audiradio Q3 2026 |
| PT | Marktest Bareme Rádio 2026 |
| BR | Kantar IBOPE SP 2026 |

Neu aufgenommen u. a.: Radio Arabella München, Arabella Bayern, Radio Arabella Wien, Antenne Bayern, BAYERN 1, ROCK ANTENNE, HIT RADIO FFH, Radio Gong 96.3, Kronehit, Radio 88.6, Antenne Steiermark, SRF 1, RTS La 1ère, RSI Rete Uno, Energy Zürich, Radio 24, LBC, Heart UK, Capital UK, Classic FM, WNYC, KUTX, Europe 1, NRJ, Skyrock, COPE, LOS40, RTL 102.5, RDS, Radio 105, Radio Kiss Kiss, Rádio Comercial, RFM, Rádio Renascença, BandNews FM, Alpha FM, Antena 1.

Entfernt (Nischen/Dubletten): `dlf-dokdeb`, `njoy`, `radioeins`, `fritz`, `cosmo`, `dasding`, `youfm`, `br-klassik`, `fluxfm`, `egofm`, `srf-virus`, `swiss-jazz`, `swiss-classic`, `fip-groove`, `fip-electro`.

## Sortierung & Datenschutz

Die Liste wird nach Favoriten, Sprache, Region, lokalen Abspielzählern und `popularityRank` sortiert. Zähler liegen nur lokal (`opennews_radio_play_counts`) und lassen sich in den Datenschutz-Einstellungen zurücksetzen. Ohne Suche und außerhalb der Favoriten zeigt die Liste 12 Sender plus Schalter „Mehr Sender“.

## Pflege

- `npm run radio:sync-android` erzeugt `RADIO_STATIONS` in `native/android/AutoAudioCatalog.java`; `node scripts/sync-android-radio-catalog.mjs --check` prüft Synchronität (auch im Unit-Test).
- `node scripts/check-radio-streams.mjs [--strict]` prüft alle Streams (HTTP-Status, Geo-Block, Audio-Header); der Workflow `feed-health-check.yml` führt ihn wöchentlich aus.

# Einheitliche & mehrsprachige Quellensuche

Dieses Dokument beschreibt Architektur, Qualitätsmetriken und Datenschutz der einheitlichen Quellensuche (`src/lib/search/unifiedSearch.ts`, `src/lib/search/textTransliteration.ts`, `src/lib/search/sourceSearch.ts`).

## Suchqualität Vorher / Nachher

Basis ist das Benchmark-Fixture [`src/lib/search/__fixtures__/search-queries.json`](../../src/lib/search/__fixtures__/search-queries.json) mit **125 Testanfragen** (**52** Radio-, **73** Nachrichten-/Podcast-/Video-Anfragen inkl. Teilnamen, Tippfehler, Umlauten, Abkürzungen, Länder-/Typkombinationen sowie arabischen, kyrillischen und griechischen Schreibweisen):

| Kennzahl | Vorher (`sourceSearch.ts` allein) | Nachher (`unifiedSearch.ts`) | Mindestziel (Unit-Test) |
| --- | --- | --- | --- |
| **Top-1 (alle 125 Anfragen)** | 52 / 125 (41,6 %) | **124 / 125 (99,2 %)** | ≥ 85 % |
| **Top-3 (alle 125 Anfragen)** | 56 / 125 (44,8 %) | **125 / 125 (100,0 %)** | ≥ 95 % |
| **Top-1 (nur 73 Katalog-Quellen)** | 52 / 73 (71,2 %) | — | — |
| **Top-3 (nur 73 Katalog-Quellen)** | 56 / 73 (76,7 %) | — | — |
| **Latenz (236 Einträge, warm)** | — | p50 **10,67 ms** · p95 **16,05 ms** · max **19,34 ms** | < 50 ms |

## Funktionsweise

1. **Einheitlicher Vorab-Index (`buildUnifiedIndex`):** Alle 164 Kuratierten Feeds, eigene Feeds (`custom`) und 72 Radiosender werden einmalig pro Quellenänderung in Wort-, Alias- und Metadaten-Tokens zerlegt (`radio`, `news`, `podcast`, `video`, `custom`).
2. **Unicode & Transliteration (`textTransliteration.ts`):**
   - Tokenisierung mit Unicode-Klassen (`\p{L}`, `\p{N}`) statt ASCII-Beschränkung (`a-z0-9`).
   - Faltung von Umlauten (`ä/ö/ü/ß`), türkischen Buchstaben (`İ/ı/ş/ğ/ç`) und Akzenten.
   - Bidirektionale Transliteration für Kyrillisch, Griechisch (inkl. `μπ -> b`, `ντ -> d`, `γκ/γγ -> g`, `ου -> ou`) und Arabisch plus Konsonanten-Skelette (`consonantSkeleton`).
3. **Fehlertoleranz & Wortreihenfolge:** Damerau-Levenshtein-Distanz mit längenabhängigem Budget (`<= 3` Zeichen: `0`, `4–6`: `1`, `>= 7`: `2`), Präfixtreffer sowie zusammengeschriebene Phrasen (`"soma fm"`, `"radio arabella"` ↔ `"arabella radio"`).
4. **Aliasse & Ranking:** Kuratierte `aliases` auf Nachrichten-, Podcast- und Radio-Einträgen (z. B. `"arabella"` / `"арабелла"` / `"أرابيلا"` / `"αραμπέλα"` → *Radio Arabella München*, `"nytimes"` → *The New York Times*, `"sz"` → *Süddeutsche Zeitung*), gewichtet mit Beliebtheit (`popularityRank`), aktiver App-Sprache, Abos und lokalen Abspielzählern (`opennews_radio_play_counts`).
5. **Leere Suche & Nulltreffer:** Bei leerer Eingabe zeigt die Suche lokal zuerst zuletzt/häufig gespielte Sender, danach passende beliebte Sender & Quellen der App-Sprache (`getEmptySearchSuggestions`). Bei null Treffern liefert `searchUnified` optional ein „Meintest du …?“ sowie den direkten Weg zu **Eigene Quelle / URL hinzufügen**.

## Datenschutz

Die gesamte Indizierung, Bewertung und Vorschlagsberechnung findet ausschließlich lokal im Arbeitsspeicher bzw. `localStorage` des Geräts statt. Suchbegriffe werden niemals an Server gesendet; der Endpunkt `/api/feeds/discover` wird weiterhin nur nach ausdrücklicher Nutzeraktion aufgerufen.

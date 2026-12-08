# Artikelvolltext

Standardmäßig zeigt der OpenNews-Reader pro Quelle **nur den vom Feed gelieferten Kurztext** mit einem direkten Link zur Originalquelle an. Nutzer können den Volltext-Abruf je Quelle im Reader bewusst per Opt-in aktivieren (und jederzeit wieder ausschalten).

Bei aktiviertem Opt-in extrahieren Web und Android den redaktionellen Text (über Mozilla Readability bzw. `HTMLRewriter` auf Cloudflare Pages) und stellen Textabsätze und Zwischenüberschriften dar.

## Technische Schutzmaßnahmen

- **Kein serverseitiges Caching:** `/api/article/extract` liefert Antworten immer mit `Cache-Control: no-store` aus und legt keine extrahierten Volltexte auf dem Server ab.
- **Keine Paywall-Umgehung:** Sobald Paywall-Markup erkannt wird (`hasPaywallMarkup` in `src/lib/publisherPolicy.ts` bzw. `blockedWall`), wird kein Volltext extrahiert, sondern auf das Original verlinkt.
- **Robots-Richtlinien:** `X-Robots-Tag`-Header sowie `<meta name="robots|googlebot|bingbot|...">`-Angaben mit `noarchive`, `noai` oder `noimageai` werden respektiert; solche Seiten werden nicht extrahiert.
- **Transparenter User-Agent:** Abrufe identifizieren sich mit `OpenNews/1.0 (+https://opennews-app.pages.dev; RSS Reader)`.
- **Verlags-Opt-out:** Verlage können Domains per `DEFAULT_OPTOUT_DOMAINS` (`src/lib/publisherPolicy.ts`) oder Umgebungsvariable `OPENNEWS_OPTOUT_DOMAINS` dauerhaft sperren lassen. Siehe auch [Quellen und Nutzungsrechte](../legal/quellen-rechte.md).
- **Begrenzter Worker-Parser (`server.ts`):** Im lokalen Express-Server läuft das JSDOM-/Readability-Parsing isoliert in einem begrenzten `worker_threads`-Pool (`src/lib/articleExtractPool.ts`), damit der Event-Loop frei bleibt. Standardgrenzen sind `1 MiB` HTML-Größe (`OPENNEWS_ARTICLE_MAX_BYTES`), `3 s` Parse-Timeout (`OPENNEWS_ARTICLE_PARSE_TIMEOUT_MS`), höchstens `2` gleichzeitige Worker (`OPENNEWS_ARTICLE_PARSE_CONCURRENCY`) und höchstens `8` Warteschlangenplätze (`OPENNEWS_ARTICLE_PARSE_MAX_QUEUE`); Überschreitungen liefern HTTP `413`, `504` bzw. `503` mit `Retry-After`.

## Hinweise zu Urheberrecht und Offline-Kopien

- [§ 87g UrhG – Rechte des Presseverlegers](https://www.gesetze-im-internet.de/urhg/__87g.html)
- [§ 53 UrhG – Vervielfältigungen zum privaten und sonstigen eigenen Gebrauch](https://www.gesetze-im-internet.de/urhg/__53.html)
- [Mozilla Readability](https://github.com/mozilla/readability)

Die App legt Offline-Kopien lokal ab (`offlineArticle.ts`), sodass sie anschließend unter „Gespeichert“ verfügbar sind: Sie hält höchstens **60** manuell gespeicherte sowie getrennt davon bis zu **25** vorgeladene Offline-Kopien (`MAX_MANUAL_OFFLINE_ARTICLES` / `MAX_PRELOAD_OFFLINE_ARTICLES`). Das Titelbild wird mitgespeichert (bis 2 MB, Rasterbild-MIME-Prüfung), nachdem die Bild-URL per `isSafeHttpUrl` auf öffentliche HTTP/HTTPS-Ziele geprüft wurde — im Web über `fetch`/Cache, auf Android ausschließlich über das native Plugin `SafeFetch` auf Basis von `SafeHttp`. Kopien können im Leser wieder entfernt werden. Das Hintergrund-Vorladen (`offlinePreload.ts`) lädt ausschließlich Artikel aus Quellen mit aktiviertem Volltext-Opt-in.

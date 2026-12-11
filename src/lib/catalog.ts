import type { AppLanguage, FeedFormat, NewsCategory, NewsSource } from '../types/news';

type SourceCategory = Exclude<NewsCategory, 'Alle' | 'Für dich'>;

type SourceTuple = readonly [
  id: string,
  name: string,
  url: string,
  format: FeedFormat,
  category: SourceCategory,
  description: string,
  language: AppLanguage,
  region: string,
  shortCode: string,
  accentColor: string,
  recommended?: boolean,
  tags?: readonly string[],
];

const shortChannels = [
  ['zdfheute-clips', 'ZDFheute', 'UCeqKIgPQfNInOswGRWt48kQ', 'Politik', 'Politik und aktuelle Ereignisse.', 'ZDF', 'de', 'DE'],
  ['br24-clips', 'BR24', 'UCcweJsCV2TUP_kzMX25U-oQ', 'Gesellschaft', 'Aktuelle Meldungen und regionale Themen aus Bayern.', 'BR', 'de', 'DE'],
  ['quarks-clips', 'Quarks', 'UC1Y7onDsPyfP-lu--SXF-ew', 'Wissenschaft', 'Wissenschaft, Gesundheit und Alltag.', 'Q', 'de', 'DE'],
  ['terrax-clips', 'Terra X Lesch & Co', 'UC5E9-r42JlymhLPnDv2wHuA', 'Wissenschaft', 'Klima, Natur und Wissenschaft erklärt.', 'TX', 'de', 'DE'],
  ['mrwissen2go-clips', 'MrWissen2go', 'UCZHpIFMfoJJ_1QxNGLJTzyA', 'Politik', 'Politik und Zeitgeschehen im Zusammenhang.', 'MW', 'de', 'DE'],
  ['finanzfluss-clips', 'Finanzfluss', 'UCeARcCUiZg79SQQ-2_XNlXQ', 'Wirtschaft', 'Finanzwissen und Wirtschaft.', 'FF', 'de', 'DE'],
  ['strgf-clips', 'STRG_F', 'UCfa7jJFYnn3P5LdJXsFkrjw', 'Gesellschaft', 'Ausschnitte aus investigativen Reportagen.', 'STRG', 'de', 'DE'],
  ['wdrdoku-clips', 'WDR Doku', 'UCUuab1dctZzN5ZmRmQnTzkg', 'Gesellschaft', 'Dokumentarische Einblicke in den Alltag.', 'WDR', 'de', 'DE'],
  ['sportschau-clips', 'Sportschau', 'UCRFsyeKu07-LnHDG44O6uCA', 'Sport', 'Sportnachrichten und Hintergründe.', 'ARD', 'de', 'DE'],
  ['ct3003-clips', 'c’t 3003', 'UC1t9VFj-O6YUDPQxaVg-NkQ', 'Technologie', 'Computer, Software und KI.', 'c’t', 'de', 'DE'],
  ['weltspiegel-clips', 'Weltspiegel', 'UCFoKXoDoExwtBWdSTCIdEVQ', 'Europa', 'Auslandsreportagen und Alltag weltweit.', 'ARD', 'de', 'DE'],
  ['zdfbesseresser-clips', 'ZDF besseresser', 'UC-NZazksH-lR-Mif-3DZL3g', 'Gesellschaft', 'Lebensmittel und Ernährung.', 'ZDF', 'de', 'DE'],
  ['spiegel-yt', 'DER SPIEGEL Video', 'UC1w6pNGiiLdZgyNpXUnA4Zw', 'Politik', 'Reportagen, Recherchen und Shorts vom SPIEGEL.', 'SP', 'de', 'DE'],
  ['mailab-clips', 'MAITHINK X', 'UCyHDQ5C6z1NDmJ4g6SerW8g', 'Wissenschaft', 'Wissenschaftlich fundierte Clips & Analysen.', 'MX', 'de', 'DE'],
  ['kurzgesagt-de', 'Dinge Erklärt – Kurzgesagt', 'UCwRH985XgMYXQ6NxXDo8npw', 'Wissenschaft', 'Wissenschaft, Universum & Zukunft animiert erklärt.', 'KG', 'de', 'DE'],
  ['esa-clips', 'European Space Agency', 'UCIBaDdAbGlFDeS33shmlD0A', 'Wissenschaft', 'European spaceflight, astronomy and missions.', 'ESA', 'en', 'EU'],
  ['bbc-yt', 'BBC News Video', 'UC16niRr50-MSBwiO3YDb3RA', 'Europa', 'Breaking news reports, explainers and vertical Shorts.', 'BBC', 'en', 'UK'],
  ['guardian-yt', 'The Guardian Video', 'UCHpw8xwDNhU9gdohEcJu4aA', 'Europa', 'Documentaries, global reporting and news Shorts.', 'GDN', 'en', 'UK'],
  ['vox-yt', 'Vox', 'UCLXo7UDZvByw2ixzpQCufnA', 'Gesellschaft', 'Visual journalism, explainers and vertical clips.', 'VOX', 'en', 'US'],
  ['veritasium-yt', 'Veritasium', 'UCHnyfMqiRRG1u-2MsSQLbXA', 'Wissenschaft', 'Science, physics, engineering and curiosity Shorts.', 'VER', 'en', 'US'],
  ['kurzgesagt-en', 'Kurzgesagt – In a Nutshell', 'UCsXVk37bltHxD1rDPwtNM8Q', 'Wissenschaft', 'Animated science, philosophy and future explainers.', 'KG', 'en', 'INT'],
  ['ted-ed-yt', 'TED-Ed', 'UCsooa4yRKGN_zEE8iknghZA', 'Wissenschaft', 'Short animated lessons across science and history.', 'TED', 'en', 'US'],
  ['mkbhd-yt', 'Marques Brownlee', 'UCBJycsmduvYEL83R_U4JriQ', 'Technologie', 'In-depth tech reviews, AI hardware and Shorts.', 'MKB', 'en', 'US'],
  ['nasa-yt', 'NASA Video', 'UCLA_DiR1FfKNvjuUpBHmylQ', 'Wissenschaft', 'Launches, Earth observation and space exploration.', 'NASA', 'en', 'US'],
  ['aljazeera-yt', 'Al Jazeera English Video', 'UCNye-wNBqNL5ZzHSJj3l8Bg', 'Politik', 'International news bulletins and vertical Shorts.', 'AJE', 'en', 'INT'],
  ['euronews-yt', 'Euronews Video', 'UCSrZ3UV4jOidv8ppoVuvW9Q', 'Europa', 'European news clips, live updates and Shorts.', 'EUR', 'en', 'EU'],
  ['economist-yt', 'The Economist Video', 'UC0p5jTq6Xx_DosDFxVXnWaQ', 'Wirtschaft', 'Global affairs, business and data journalism clips.', 'ECO', 'en', 'UK'],
  ['ft-yt', 'Financial Times Video', 'UCoUxsWakJucWg46KW5RsvPw', 'Wirtschaft', 'Markets, geopolitics and concise finance Shorts.', 'FT', 'en', 'UK'],
  ['wsj-yt', 'Wall Street Journal Video', 'UCK7tptUDHh-RYDsdxO1-5QQ', 'Wirtschaft', 'Business, tech and world news explainers & Shorts.', 'WSJ', 'en', 'US'],
  ['bloomberg-orig', 'Bloomberg Originals', 'UCUMZ7gohGI9HcU9VNsr2FJQ', 'Wirtschaft', 'Tech, economy, climate and markets documentaries.', 'BBG', 'en', 'US'],
  ['cnbc-yt', 'CNBC Television', 'UCrp_UI8XtuYfpiqluWLD7Lw', 'Wirtschaft', 'Business news, market insights and tech clips.', 'CNBC', 'en', 'US'],
  ['skynews-yt', 'Sky News Video', 'UCoMdktPbSTixAyNGwb-UYkQ', 'Europa', 'UK and international breaking news video & Shorts.', 'SKY', 'en', 'UK'],
  ['brut-fr', 'Brut', 'UCSKdvgqdnj72_SLggp7BDTg', 'Gesellschaft', 'Vidéos courtes, reportages sociaux et Shorts.', 'BRUT', 'fr', 'FR'],
  ['hugodecrypte', 'HugoDécrypte', 'UCAcAnMF0OrCtUep3Y4M-ZPw', 'Politik', 'Actus du jour, décryptages rapides et Shorts.', 'HUGO', 'fr', 'FR'],
  ['france24-fr-yt', 'FRANCE 24 Vidéo', 'UCCCPCZNChQdGa9EkATeye4g', 'Europa', 'Actualité internationale en continu et Shorts.', 'F24', 'fr', 'FR'],
  ['arte-fr', 'ARTE Vidéo', 'UCwI-JbGNsojunnHbFAc0M4Q', 'Kultur', 'Documentaires, culture, géopolitique et Shorts.', 'ARTE', 'fr', 'FR'],
  ['dw-es-yt', 'DW Español Video', 'UCT4Jg8h03dD0iN3Pb5L0PMA', 'Europa', 'Noticias de Europa y América Latina en vídeo y Shorts.', 'DW', 'es', 'ES'],
  ['visualpolitik', 'VisualPolitik', 'UCJQQVLyM6wtPleV4wFBK06g', 'Politik', 'Geopolítica, economía internacional y análisis.', 'VP', 'es', 'ES'],
  ['rtve-yt', 'RTVE Noticias Video', 'UC7QZIf0dta-XPXsp9Hv4dTw', 'Politik', 'Actualidad de España e internacional en vídeo.', 'RTVE', 'es', 'ES'],
  ['euronews-es-yt', 'Euronews Español Video', 'UCyoGb3SMlTlB8CLGVH4c8Rw', 'Europa', 'Noticias de Europa y del mundo en vídeo y Shorts.', 'EUR', 'es', 'EU'],
  ['fanpage-it', 'Fanpage.it Video', 'UCWJhBqnyVdHAuxexgjghNFw', 'Gesellschaft', 'Inchieste, cronaca, attualità italiana e Shorts.', 'FP', 'it', 'IT'],
  ['bbc-br-yt', 'BBC News Brasil Vídeo', 'UCthbIFAxbXTTQEC7EcQvP1Q', 'Politik', 'Reportagens, explicações e Shorts em português.', 'BBC', 'pt', 'BR'],
] as const;

export const clipSourceIds = new Set<string>(['tagesschau-youtube', ...shortChannels.map(([id]) => id)]);

const clipSources: NewsSource[] = shortChannels.map(([id, name, channelId, category, description, shortCode, language, region]) => ({
  id,
  name,
  url: `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`,
  format: 'podcast',
  category,
  description,
  language,
  region,
  tags: ['video', 'clips', 'shorts', 'youtube'],
  recommended: true,
  subscribed: false,
  accentColor: '#2563EB',
  shortCode,
}));

const CATALOG_ENTRIES: readonly SourceTuple[] = [
  // ── Deutsch (DACH) ────────────────────────────────────────────────────────
  ['tagesschau', 'Tagesschau', 'https://www.tagesschau.de/infoservices/alle-meldungen-100~rss2.xml', 'rss', 'Politik', 'Aktuelle Nachrichten aus Deutschland und der Welt (ARD).', 'de', 'DE', 'TS', '#3B82F6', true, ['ard', 'nachrichten', 'eilmeldung']],
  ['zdfheute', 'ZDFheute', 'https://www.zdfheute.de/rss/zdf/nachrichten', 'rss', 'Politik', 'Politik, Wirtschaft, Gesellschaft und Analysen vom ZDF.', 'de', 'DE', 'ZDF', '#F59E0B', true, ['zdf', 'nachrichten']],
  ['deutschlandfunk', 'Deutschlandfunk', 'https://www.deutschlandfunk.de/nachrichten-100.rss', 'rss', 'Politik', 'Sachliche Nachrichten und Hintergründe im Ticker.', 'de', 'DE', 'DLF', '#60A5FA', true, ['radio', 'öffentlich-rechtlich']],
  ['dlf-kultur', 'Deutschlandfunk Kultur', 'https://www.deutschlandfunkkultur.de/neue-beitraege-dlf-kultur-100.rss', 'rss', 'Kultur', 'Kultur, Literatur, Film, Musik und Gesellschaftsdebatten.', 'de', 'DE', 'DK', '#8B5CF6', false, ['kultur', 'feuilleton']],
  ['faz', 'FAZ.NET', 'https://www.faz.net/rss/aktuell', 'rss', 'Wirtschaft', 'Frankfurter Allgemeine Zeitung — Politik, Wirtschaft & Feuilleton.', 'de', 'DE', 'FAZ', '#64748B', true, ['zeitung', 'finanzen']],
  ['spiegel', 'DER SPIEGEL', 'https://www.spiegel.de/schlagzeilen/index.rss', 'rss', 'Politik', 'Eilmeldungen, Recherchen und Hintergründe.', 'de', 'DE', 'SP', '#EF4444', true, ['magazin', 'investigativ']],
  ['zeit', 'ZEIT ONLINE', 'https://newsfeed.zeit.de/index', 'rss', 'Gesellschaft', 'Einordnungen, Debatten und Analysen aus Politik & Kultur.', 'de', 'DE', 'ZO', '#475569', true, ['analyse', 'hintergrund']],
  ['sueddeutsche', 'Süddeutsche Zeitung', 'https://rss.sueddeutsche.de/rss/Alles', 'rss', 'Politik', 'Alle aktuellen Meldungen der Süddeutschen Zeitung.', 'de', 'DE', 'SZ', '#38BDF8', true, ['münchen', 'zeitung']],
  ['handelsblatt', 'Handelsblatt', 'https://feeds.cms.handelsblatt.com/schlagzeilen', 'rss', 'Wirtschaft', 'Finanzen, DAX, Konjunktur und globale Märkte.', 'de', 'DE', 'HB', '#F97316', true, ['börse', 'finanzen', 'dax']],
  ['wiwo', 'WirtschaftsWoche', 'https://www.wiwo.de/contentexport/feed/rss/schlagzeilen', 'rss', 'Wirtschaft', 'Unternehmen, Märkte, Technologie und Geldanlage.', 'de', 'DE', 'WW', '#EA580C', false, ['finanzen', 'unternehmen']],
  ['welt', 'WELT', 'https://www.welt.de/feeds/latest.rss', 'rss', 'Politik', 'Nachrichten, Wirtschaft, Meinung und Sport.', 'de', 'DE', 'W', '#0EA5E9', true],
  ['ntv', 'n-tv', 'https://www.n-tv.de/rss', 'rss', 'Politik', 'Aktuelle Nachrichten, Ticker und Analysen.', 'de', 'DE', 'NTV', '#DC2626', true],
  ['rnd', 'RND', 'https://www.rnd.de/arc/outboundfeeds/rss/', 'rss', 'Politik', 'RedaktionsNetzwerk Deutschland — Überregionale Nachrichten.', 'de', 'DE', 'RND', '#0284C7', false],
  ['bild', 'BILD', 'https://www.bild.de/feed/alles.xml', 'rss', 'Gesellschaft', 'Eilmeldungen, Boulevard, Politik und Sport.', 'de', 'DE', 'B', '#DC2626', false],
  ['dw', 'Deutsche Welle', 'https://rss.dw.com/rdf/rss-de-all', 'rss', 'Europa', 'Internationale Nachrichten und Europa auf Deutsch.', 'de', 'DE', 'DW', '#2563EB', true, ['international', 'welt']],
  ['taz', 'taz', 'https://taz.de/!p4608;rss/', 'rss', 'Gesellschaft', 'Politik, Gesellschaft, Ökologie und Kultur.', 'de', 'DE', 'TAZ', '#B91C1C', true],
  ['heise', 'heise online', 'https://www.heise.de/rss/heise-atom.xml', 'atom', 'Technologie', 'IT-News, KI, Security, Hardware und Netzpolitik.', 'de', 'DE', 'HO', '#38BDF8', true, ['it', 'tech', 'ki', 'ai']],
  ['the-decoder', 'THE DECODER', 'https://the-decoder.de/feed/', 'rss', 'Technologie', 'Nachrichten und Einordnung zu künstlicher Intelligenz.', 'de', 'DE', 'TD', '#52525B', true, ['ki', 'ai', 'llm']],
  ['golem', 'Golem.de', 'https://rss.golem.de/rss.php?feed=RSS2.0', 'rss', 'Technologie', 'IT-Nachrichten, Software-Entwicklung, Wissenschaft & Technik.', 'de', 'DE', 'GO', '#22C55E', true, ['it', 'software']],
  ['netzpolitik', 'netzpolitik.org', 'https://netzpolitik.org/feed/', 'rss', 'Technologie', 'Digitale Freiheitsrechte, Datenschutz und Netzpolitik.', 'de', 'DE', 'NP', '#10B981', true, ['datenschutz', 'digital']],
  ['t3n', 't3n Magazin', 'https://t3n.de/rss.xml', 'rss', 'Technologie', 'Digitalwirtschaft, Startups, KI und Web-Technologien.', 'de', 'DE', 't3n', '#F43F5E', false, ['startups', 'digital']],
  ['spektrum', 'Spektrum.de', 'https://www.spektrum.de/alias/rss/spektrum-de-rss-feed/996406', 'rss', 'Wissenschaft', 'Forschung, Physik, Medizin, Astronomie und Klima.', 'de', 'DE', 'SPK', '#6366F1', true, ['forschung', 'naturwissenschaft']],
  ['sportschau-rss', 'Sportschau', 'https://www.sportschau.de/index~rss2.xml', 'rss', 'Sport', 'Fußball, Bundesliga, Olympia und internationaler Sport.', 'de', 'DE', 'ARD', '#0284C7', true, ['fußball', 'bundesliga']],
  ['standard', 'DER STANDARD', 'https://www.derstandard.at/rss', 'rss', 'Politik', 'Nachrichten und Analysen aus Österreich.', 'de', 'AT', 'STD', '#EC4899', true, ['wien', 'österreich']],
  ['orf', 'ORF News', 'https://rss.orf.at/news.xml', 'rss', 'Politik', 'Nachrichten des Österreichischen Rundfunks.', 'de', 'AT', 'ORF', '#2563EB', true, ['österreich']],
  ['srf', 'SRF News', 'https://www.srf.ch/news/bnf/rss/1890', 'rss', 'Politik', 'Nachrichten aus der Schweiz und der Welt.', 'de', 'CH', 'SRF', '#DC2626', true, ['schweiz']],
  ['nzz', 'Neue Zürcher Zeitung', 'https://www.nzz.ch/recent.rss', 'rss', 'Politik', 'Schweizer Qualitätsjournalismus, Wirtschaft und Weltpolitik.', 'de', 'CH', 'NZZ', '#334155', true, ['schweiz', 'zürich']],
  ['presseportal', 'Presseportal', 'https://www.presseportal.de/rss/presseportal.rss2', 'rss', 'Gesellschaft', 'Originalmitteilungen von Organisationen und Unternehmen.', 'de', 'DE', 'PP', '#2563EB', false],
  ['tagesschau-youtube', 'tagesschau auf YouTube', 'https://www.youtube.com/feeds/videos.xml?channel_id=UC5NOEUbkLheQcaaRldYW5GA', 'podcast', 'Politik', 'Nachrichten, Erklärvideos und Hochkant-Clips der tagesschau.', 'de', 'DE', 'ARD', '#2563EB', true, ['video', 'youtube']],
  ['tagesschau-100s', 'Tagesschau in 100 Sek.', 'https://www.tagesschau.de/multimedia/sendung/tagesschau_in_100_sekunden/podcast-ts100-video-100~podcast.xml', 'podcast', 'Politik', 'Video-Nachrichtenüberblick als Podcast-Feed.', 'de', 'DE', '100s', '#60A5FA', false, ['video']],
  ['tagesschau-20-video', 'Tagesschau 20 Uhr (Video)', 'https://www.tagesschau.de/tagesschau_20_uhr/podcast-ts2000-video-100~podcast.xml', 'podcast', 'Politik', 'Die 20-Uhr-Nachrichten als Video.', 'de', 'DE', 'ARD', '#2563EB', false, ['video']],
  ['tagesschau-20-audio', 'Tagesschau 20 Uhr (Audio)', 'https://www.tagesschau.de/tagesschau_20_uhr/podcast-ts2000-audio-100~podcast.xml', 'podcast', 'Politik', 'Die 20-Uhr-Nachrichten zum Nachhören.', 'de', 'DE', 'ARD', '#2563EB', false, ['audio']],
  ['dlf-nachrichten-audio', 'Deutschlandfunk Nachrichten (Audio)', 'https://www.deutschlandfunk.de/nachrichten-108.xml', 'podcast', 'Politik', 'Aktuelle Nachrichten aus Deutschland und der Welt zum Anhören.', 'de', 'DE', 'DLF', '#2563EB', false, ['audio']],
  ['tagesthemen-video', 'Tagesthemen (Video)', 'https://www.tagesschau.de/tagesthemen/podcast-tt-video-100~podcast.xml', 'podcast', 'Politik', 'Die Tagesthemen als Video.', 'de', 'DE', 'ARD', '#2563EB', false, ['video']],
  ['tagesschau-100s-audio', 'Tagesschau in 100 Sek. (Audio)', 'https://www.tagesschau.de/tagesschau_in_100_sekunden/podcast-ts100-audio-100~podcast.xml', 'podcast', 'Politik', 'Die wichtigsten Meldungen als kurzer Hörbeitrag.', 'de', 'DE', 'ARD', '#2563EB', false, ['audio']],
  ['tagesthemen-audio', 'Tagesthemen (Audio)', 'https://www.tagesschau.de/tagesthemen/podcast-tt-audio-100~podcast.xml', 'podcast', 'Politik', 'Die Tagesthemen zum Nachhören als Audio-Podcast.', 'de', 'DE', 'ARD', '#2563EB', false, ['audio', 'ard', 'tagesthemen', 'nachrichten']],
  ['zdf-heute-journal-podcast', 'heute journal – der Podcast', 'https://cdn.audiorella.com/podcasts/1477-heute-journal-der-podcast/feed.rss', 'podcast', 'Politik', 'Hintergründe und Einordnungen aus der ZDF-heute-journal-Redaktion.', 'de', 'DE', 'ZDF', '#F59E0B', true, ['podcast', 'audio', 'zdf', 'heute journal']],
  ['ndr-info-nachrichten', 'NDR Info Nachrichten (Audio)', 'https://www.ndr.de/nachrichten/info/podcast4370.xml', 'podcast', 'Politik', 'Die aktuellen NDR Info Nachrichten zum Nachhören.', 'de', 'DE', 'NDR', '#1D4ED8', false, ['audio', 'ndr', 'nachrichten']],
  ['srf-echo-der-zeit', 'SRF Echo der Zeit', 'https://www.srf.ch/feed/podcast/sd/28549e81-c453-4671-92ad-cb28796d06a8.xml', 'podcast', 'Politik', 'Das tägliche Hintergrundmagazin von Radio SRF.', 'de', 'CH', 'SRF', '#DC2626', true, ['podcast', 'audio', 'schweiz', 'srf']],
  ['dlf-der-tag', 'Deutschlandfunk – Der Tag', 'https://www.deutschlandfunk.de/podcast-104.xml', 'podcast', 'Politik', 'Einordnung zu den wichtigsten Themen des Tages.', 'de', 'DE', 'DLF', '#2563EB', false, ['audio']],
  ['dlf-aktuell', 'Deutschlandfunk aktuell', 'https://www.deutschlandfunk.de/informationen-am-morgen-102.xml', 'podcast', 'Politik', 'Aktuelle Berichte und Interviews zum Anhören.', 'de', 'DE', 'DLF', '#2563EB', false, ['audio']],

  // ── English (UK, US, EU & Global) ─────────────────────────────────────────
  ['bbc', 'BBC World News', 'https://feeds.bbci.co.uk/news/world/rss.xml', 'rss', 'Europa', 'Global breaking news, correspondents, and analysis.', 'en', 'UK', 'BBC', '#DC2626', true, ['world', 'uk', 'international']],
  ['guardian', 'The Guardian', 'https://www.theguardian.com/international/rss', 'rss', 'Europa', 'Independent international journalism, Europe, and analysis.', 'en', 'UK', 'TG', '#2563EB', true, ['world', 'uk', 'culture']],
  ['npr', 'NPR News', 'https://feeds.npr.org/1001/rss.xml', 'rss', 'Politik', 'Public radio news, U.S. & world reporting, and culture.', 'en', 'US', 'NPR', '#0284C7', true, ['usa', 'public']],
  ['nytimes-world', 'The New York Times', 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml', 'rss', 'Politik', 'Global affairs, investigations, and international coverage.', 'en', 'US', 'NYT', '#1E293B', true, ['usa', 'world']],
  ['aljazeera', 'Al Jazeera English', 'https://www.aljazeera.com/xml/rss/all.xml', 'rss', 'Politik', 'International news, Middle East, Africa, Asia, and world affairs.', 'en', 'INT', 'AJE', '#D97706', true, ['global', 'world']],
  ['euronews-en', 'Euronews', 'https://www.euronews.com/rss?format=mrss&level=theme&name=news', 'rss', 'Europa', 'Pan-European news, EU politics, and international headlines.', 'en', 'EU', 'EUR', '#0EA5E9', true, ['europe', 'eu']],
  ['politico-eu', 'POLITICO Europe', 'https://www.politico.eu/feed/', 'rss', 'Europa', 'European Union politics, Brussels policy, and elections.', 'en', 'EU', 'POL', '#B91C1C', true, ['eu', 'brussels']],
  ['france24-en', 'France 24 English', 'https://www.france24.com/en/rss', 'rss', 'Europa', 'International news from a European perspective.', 'en', 'INT', 'F24', '#0284C7', false, ['world', 'europe']],
  ['dw-en', 'DW News (English)', 'https://rss.dw.com/rdf/rss-en-all', 'rss', 'Europa', 'Germany, Europe, and global news from Deutsche Welle.', 'en', 'INT', 'DW', '#2563EB', false, ['germany', 'europe']],
  ['cnbc', 'CNBC World', 'https://www.cnbc.com/id/100727362/device/rss/rss.html', 'rss', 'Wirtschaft', 'Global business, markets, finance, and economy.', 'en', 'US', 'CNB', '#0369A1', true, ['markets', 'finance', 'stocks']],
  ['hackernews', 'Hacker News', 'https://news.ycombinator.com/rss', 'rss', 'Technologie', 'Software engineering, computer science, AI, and startups.', 'en', 'US', 'HN', '#F97316', true, ['dev', 'ai', 'startups']],
  ['arstechnica', 'Ars Technica', 'https://feeds.arstechnica.com/arstechnica/index/', 'rss', 'Technologie', 'In-depth technology, spaceflight, IT, and science reporting.', 'en', 'US', 'ARS', '#EA580C', true, ['tech', 'science']],
  ['theverge', 'The Verge', 'https://www.theverge.com/rss/index.xml', 'atom', 'Technologie', 'Consumer tech, AI, gadgets, science, and digital culture.', 'en', 'US', 'VRG', '#EC4899', true, ['tech', 'gadgets', 'ai']],
  ['wired', 'WIRED', 'https://www.wired.com/feed/rss', 'rss', 'Technologie', 'How emerging technology shapes culture, economy, and politics.', 'en', 'US', 'WRD', '#18181B', false, ['tech', 'ai', 'culture']],
  ['techcrunch', 'TechCrunch', 'https://techcrunch.com/feed/', 'rss', 'Technologie', 'Startups, venture capital, AI, and Silicon Valley news.', 'en', 'US', 'TC', '#16A34A', false, ['startups', 'ai']],
  ['mit-tech', 'MIT Technology Review', 'https://www.technologyreview.com/feed/', 'rss', 'Technologie', 'Deep reporting on AI, biotech, climate tech, and computing.', 'en', 'US', 'MIT', '#0F172A', true, ['ai', 'research']],
  ['restofworld', 'Rest of World', 'https://restofworld.org/feed/', 'rss', 'Technologie', 'Global tech stories outside Silicon Valley across Asia, Africa & LatAm.', 'en', 'INT', 'RoW', '#7C3AED', false, ['global', 'tech']],
  ['nasa', 'NASA Breaking News', 'https://www.nasa.gov/feed/', 'rss', 'Wissenschaft', 'Space missions, astronomy, exoplanets, and Earth science.', 'en', 'US', 'NSA', '#2563EB', true, ['space', 'astronomy']],
  ['nature', 'Nature News', 'https://www.nature.com/nature.rss', 'rss', 'Wissenschaft', 'Peer-reviewed breakthroughs in science, medicine, and climate.', 'en', 'UK', 'NAT', '#1D4ED8', true, ['science', 'research']],
  ['sciencedaily', 'ScienceDaily', 'https://www.sciencedaily.com/rss/all.xml', 'rss', 'Wissenschaft', 'Latest research news from universities and labs worldwide.', 'en', 'US', 'SD', '#0284C7', false, ['science', 'health']],
  ['bbc-sport', 'BBC Sport', 'https://feeds.bbci.co.uk/sport/rss.xml', 'rss', 'Sport', 'Football, Premier League, Formula 1, tennis, and global sport.', 'en', 'UK', 'BBS', '#EAB308', true, ['football', 'sports']],
  ['espn', 'ESPN', 'https://www.espn.com/espn/rss/news', 'rss', 'Sport', 'International and U.S. sports headlines and scores.', 'en', 'US', 'ESP', '#DC2626', false, ['sports', 'nba', 'nfl']],
  ['bbc-global-podcast', 'BBC Global News Podcast', 'https://podcasts.files.bbci.co.uk/p02nq0gn.rss', 'podcast', 'Politik', 'Twice-daily international audio briefing from BBC World Service.', 'en', 'UK', 'BBC', '#DC2626', true, ['audio', 'podcast']],
  ['dw-news-video', 'DW News on YouTube', 'https://www.youtube.com/feeds/videos.xml?channel_id=UCknLrEdhRCp1aegoMqRaCZg', 'podcast', 'Politik', 'International reports, live briefings, and documentaries.', 'en', 'INT', 'DW', '#2563EB', false, ['video', 'youtube']],
  ['nasa-curious-universe', 'NASA’s Curious Universe', 'https://feeds.megaphone.fm/nationalaeronauticsandspaceadministration8162188566', 'podcast', 'Wissenschaft', 'NASA audio podcast exploring spaceflight and discovery.', 'en', 'US', 'NSA', '#2563EB', false, ['audio', 'podcast']],

  // ── Français (FR, CH & International) ─────────────────────────────────────
  ['lemonde', 'Le Monde', 'https://www.lemonde.fr/rss/une.xml', 'rss', 'Politik', 'Toute l’actualité française et internationale à la une.', 'fr', 'FR', 'LM', '#1E293B', true, ['france', 'actualites']],
  ['france24-fr', 'France 24', 'https://www.france24.com/fr/rss', 'rss', 'Europa', 'L’actualité internationale en continu en français.', 'fr', 'FR', 'F24', '#0284C7', true, ['international', 'monde']],
  ['lefigaro', 'Le Figaro', 'https://www.lefigaro.fr/rss/figaro_actualites.xml', 'rss', 'Politik', 'Politique, économie, international et culture en France.', 'fr', 'FR', 'FIG', '#1D4ED8', true, ['france']],
  ['franceinfo', 'Franceinfo', 'https://www.francetvinfo.fr/titres.rss', 'rss', 'Politik', 'Les titres et dépêches en direct du service public français.', 'fr', 'FR', 'FI', '#F59E0B', true, ['direct', 'france']],
  ['liberation', 'Libération', 'https://www.liberation.fr/arc/outboundfeeds/rss-all/collection/accueil-une/?outputType=xml', 'rss', 'Gesellschaft', 'Politique, société, enquêtes et débats.', 'fr', 'FR', 'LIB', '#E11D48', false, ['societe', 'france']],
  ['rfi-fr', 'RFI', 'https://www.rfi.fr/fr/rss', 'rss', 'Europa', 'Radio France Internationale — Afrique, Europe et monde.', 'fr', 'INT', 'RFI', '#DC2626', true, ['monde', 'afrique']],
  ['lesechos', 'Les Échos', 'https://services.lesechos.fr/rss/les-echos-economie.xml', 'rss', 'Wirtschaft', 'Économie, finance, bourse et entreprises.', 'fr', 'FR', 'ECH', '#B91C1C', true, ['economie', 'finance']],
  ['numerama', 'Numerama', 'https://www.numerama.com/feed/', 'rss', 'Technologie', 'Tech, IA, cybersécurité, sciences et culture numérique.', 'fr', 'FR', 'NUM', '#7C3AED', true, ['tech', 'ia']],
  ['futura-sciences', 'Futura Sciences', 'https://www.futura-sciences.com/rss/actualites.xml', 'rss', 'Wissenschaft', 'Sciences, espace, santé, planète et innovations.', 'fr', 'FR', 'FUT', '#0891B2', true, ['sciences', 'espace']],
  ['lequipe', 'L’Équipe', 'https://dwh.lequipe.fr/api/edito/rss?path=/', 'rss', 'Sport', 'Toute l’actualité sportive, football, tennis et cyclisme.', 'fr', 'FR', 'EQP', '#DC2626', false, ['sport', 'football']],
  ['rts-info', 'RTS Info', 'https://www.rts.ch/info/?format=rss/news', 'rss', 'Politik', 'L’actualité suisse et internationale (Radio Télévision Suisse).', 'fr', 'CH', 'RTS', '#BE123C', true, ['suisse', 'schweiz']],

  // ── Español (ES & Latinoamérica) ──────────────────────────────────────────
  ['elpais', 'El País', 'https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/portada', 'rss', 'Politik', 'Noticias de última hora en España, América y el mundo.', 'es', 'ES', 'EP', '#0284C7', true, ['espana', 'internacional']],
  ['bbc-mundo', 'BBC News Mundo', 'https://feeds.bbci.co.uk/mundo/rss.xml', 'rss', 'Politik', 'Noticias internacionales, América Latina, ciencia y cultura.', 'es', 'INT', 'BBC', '#DC2626', true, ['latam', 'mundo']],
  ['elmundo', 'El Mundo', 'https://e00-elmundo.uecdn.es/elmundo/rss/portada.xml', 'rss', 'Politik', 'Actualidad de España, economía, opinión y deportes.', 'es', 'ES', 'EM', '#1E3A8A', true, ['espana']],
  ['eldiario', 'elDiario.es', 'https://www.eldiario.es/rss/', 'rss', 'Gesellschaft', 'Periodismo independiente, política y sociedad en España.', 'es', 'ES', 'ED', '#1D4ED8', true, ['espana', 'sociedad']],
  ['lavanguardia', 'La Vanguardia', 'https://www.lavanguardia.com/rss/home.xml', 'rss', 'Politik', 'Noticias de España, Cataluña, internacional y cultura.', 'es', 'ES', 'LV', '#0F172A', false, ['barcelona', 'espana']],
  ['rtve', 'RTVE Noticias', 'https://www.rtve.es/api/noticias.rss', 'rss', 'Politik', 'Información de actualidad de la radiotelevisión pública española.', 'es', 'ES', 'RTV', '#EA580C', true, ['espana', 'directo']],
  ['xataka', 'Xataka', 'https://www.xataka.com/feedburner.xml', 'rss', 'Technologie', 'Tecnología, inteligencia artificial, ciencia y consumo digital.', 'es', 'ES', 'XAT', '#16A34A', true, ['tech', 'ia', 'ciencia']],
  ['cincodias', 'Cinco Días', 'https://feeds.elpais.com/mrss-s/pages/ep/site/cincodias.elpais.com/portada', 'rss', 'Wirtschaft', 'Economía, mercados, bolsas y empresas en español.', 'es', 'ES', '5D', '#0369A1', true, ['economia', 'finanzas']],
  ['marca', 'MARCA', 'https://e00-marca.uecdn.es/rss/portada.xml', 'rss', 'Sport', 'Fútbol, LaLiga, Champions, tenis y deporte internacional.', 'es', 'ES', 'MRC', '#DC2626', false, ['futbol', 'deportes']],
  ['france24-es', 'France 24 Español', 'https://www.france24.com/es/rss', 'rss', 'Europa', 'Actualidad internacional, Europa y América Latina.', 'es', 'INT', 'F24', '#0284C7', false, ['europa', 'latam']],
  ['dw-es', 'DW Español', 'https://rss.dw.com/rdf/rss-sp-all', 'rss', 'Europa', 'Noticias de Alemania, Europa y el mundo en español.', 'es', 'INT', 'DW', '#2563EB', true, ['alemania', 'europa']],
  ['20minutos', '20minutos', 'https://www.20minutos.es/rss/', 'rss', 'Gesellschaft', 'Última hora en España, sociedad, cultura y tecnología.', 'es', 'ES', '20M', '#1D4ED8', false],

  // ── Italiano (IT & CH) ────────────────────────────────────────────────────
  ['ansa', 'ANSA', 'https://www.ansa.it/sito/ansait_rss.xml', 'rss', 'Politik', 'Agenzia di stampa italiana — notizie in tempo reale.', 'it', 'IT', 'ANS', '#15803D', true, ['italia', 'ultimora']],
  ['repubblica', 'la Repubblica', 'https://www.repubblica.it/rss/homepage/rss2.0.xml', 'rss', 'Politik', 'Politica, cronaca, economia, esteri e cultura.', 'it', 'IT', 'REP', '#1D4ED8', true, ['italia']],
  ['corriere', 'Corriere della Sera', 'https://xml2.corriereobjects.it/rss/homepage.xml', 'rss', 'Politik', 'Notizie dall’Italia e dal mondo, economia e opinioni.', 'it', 'IT', 'CDS', '#0F172A', true, ['milano', 'italia']],
  ['ilpost', 'Il Post', 'https://www.ilpost.it/italia/feed/', 'rss', 'Gesellschaft', 'Spiegazioni, approfondimenti e notizie dal mondo.', 'it', 'IT', 'PST', '#0284C7', true, ['approfondimenti', 'italia']],
  ['ilsole24ore', 'Il Sole 24 Ore', 'https://www.ilsole24ore.com/rss/italia--attualita.xml', 'rss', 'Wirtschaft', 'Economia, finanza, mercati, fisco e imprese.', 'it', 'IT', 'S24', '#EA580C', true, ['economia', 'finanza']],
  ['skytg24', 'Sky TG24', 'https://tg24.sky.it/rss/tg24_cronaca.xml', 'rss', 'Politik', 'Ultime notizie dall’Italia e dall’estero 24 ore su 24.', 'it', 'IT', 'SKY', '#0369A1', true],
  ['rainews', 'Rai News', 'https://www.rainews.it/rss/tutti', 'rss', 'Politik', 'Informazione del servizio pubblico italiano.', 'it', 'IT', 'RAI', '#2563EB', false],
  ['wired-it', 'WIRED Italia', 'https://www.wired.it/feed/rss', 'rss', 'Technologie', 'Tecnologia, innovazione, IA, scienza e cultura digitale.', 'it', 'IT', 'WIT', '#18181B', true, ['tech', 'ia', 'scienza']],
  ['gazzetta', 'La Gazzetta dello Sport', 'https://www.gazzetta.it/dynamic-feed/rss/section/last.xml', 'rss', 'Sport', 'Calcio, Serie A, Formula 1, tennis e sport.', 'it', 'IT', 'GDS', '#EC4899', false, ['calcio', 'sport']],
  ['ilfattoquotidiano', 'Il Fatto Quotidiano', 'https://www.ilfattoquotidiano.it/feed/', 'rss', 'Politik', 'Notizie, inchieste e approfondimenti dall’Italia e dal mondo.', 'it', 'IT', 'IFQ', '#B91C1C', false, ['italia', 'attualita']],

  // ── Português (PT & Brasil) ───────────────────────────────────────────────
  ['publico', 'Público', 'https://feeds.feedburner.com/PublicoRSS', 'rss', 'Politik', 'Notícias de Portugal, Europa, mundo, cultura e ciência.', 'pt', 'PT', 'PUB', '#DC2626', true, ['portugal', 'lisboa']],
  ['observador', 'Observador', 'https://observador.pt/feed/', 'rss', 'Politik', 'Atualidade em Portugal, economia, opinião e tecnologia.', 'pt', 'PT', 'OBS', '#0284C7', true, ['portugal']],
  ['rtp-noticias', 'RTP Notícias', 'https://www.rtp.pt/noticias/rss', 'rss', 'Politik', 'Informação do serviço público português em tempo real.', 'pt', 'PT', 'RTP', '#1D4ED8', true, ['portugal']],
  ['folha', 'Folha de S.Paulo', 'https://feeds.folha.uol.com.br/emcimadahora/rss091.xml', 'rss', 'Politik', 'Principais notícias do Brasil, política, economia e mundo.', 'pt', 'BR', 'FSP', '#0F172A', true, ['brasil', 'brazil']],
  ['g1', 'G1', 'https://g1.globo.com/rss/g1/', 'rss', 'Politik', 'Últimas notícias do Brasil e do mundo em tempo real.', 'pt', 'BR', 'G1', '#B91C1C', true, ['brasil', 'globo']],
  ['agenciabrasil', 'Agência Brasil', 'https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml', 'rss', 'Gesellschaft', 'Agência pública de notícias do Brasil — política, saúde e economia.', 'pt', 'BR', 'ABR', '#16A34A', false, ['brasil']],
  ['bbc-brasil', 'BBC News Brasil', 'https://feeds.bbci.co.uk/portuguese/rss.xml', 'rss', 'Politik', 'Notícias internacionais, Brasil, ciência e análises.', 'pt', 'BR', 'BBC', '#DC2626', true, ['brasil', 'mundo']],
  ['dw-brasil', 'DW Brasil', 'https://rss.dw.com/rdf/rss-br-all', 'rss', 'Europa', 'Notícias da Alemanha, Europa e mundo em português.', 'pt', 'BR', 'DW', '#2563EB', false, ['europa', 'brasil']],
  ['tecnoblog', 'Tecnoblog', 'https://tecnoblog.net/feed/', 'rss', 'Technologie', 'Tecnologia, IA, celulares, internet e inovação.', 'pt', 'BR', 'TB', '#0284C7', true, ['tech', 'brasil']],
  ['ge-globo', 'ge (Globo Esporte)', 'https://ge.globo.com/rss/ge/', 'rss', 'Sport', 'Futebol brasileiro, internacional e outros esportes.', 'pt', 'BR', 'GE', '#16A34A', false, ['futebol', 'brasil']],

  // ── Internationale Podcasts (Audio) ───────────────────────────────────────
  ['lage-der-nation', 'Lage der Nation', 'https://feeds.lagedernation.org/feeds/ldn-mp3.xml', 'podcast', 'Politik', 'Wöchentlicher Politik-Podcast mit Einordnung und Hintergrund.', 'de', 'DE', 'LdN', '#2563EB', true, ['podcast', 'audio', 'politik']],
  ['apokalypse-filterkaffee', 'Apokalypse & Filterkaffee', 'https://apokalypse-und-filterkaffee.podigee.io/feed/mp3', 'podcast', 'Gesellschaft', 'Täglicher News-Podcast mit Feuilleton, Medien und Politik.', 'de', 'DE', 'A&F', '#F59E0B', true, ['podcast', 'audio', 'morgen']],
  ['handelsblatt-today', 'Handelsblatt Today', 'https://handelsblatt-today.podigee.io/feed/mp3', 'podcast', 'Wirtschaft', 'Täglicher Wirtschafts- und Börsen-Podcast.', 'de', 'DE', 'HB', '#F97316', true, ['podcast', 'audio', 'finanzen']],
  ['dlf-forschung-audio', 'DLF Forschung aktuell', 'https://www.deutschlandfunk.de/forschung-aktuell-104.xml', 'podcast', 'Wissenschaft', 'Wissenschafts-Podcast des Deutschlandfunks.', 'de', 'DE', 'DLF', '#6366F1', false, ['podcast', 'audio', 'forschung']],
  ['npr-up-first', 'NPR Up First', 'https://feeds.npr.org/510318/podcast.xml', 'podcast', 'Politik', 'The three biggest stories of the day in 15 minutes.', 'en', 'US', 'NPR', '#2563EB', true, ['podcast', 'audio', 'daily']],
  ['npr-planet-money', 'NPR Planet Money', 'https://feeds.npr.org/510289/podcast.xml', 'podcast', 'Wirtschaft', 'The economy explained through engaging storytelling.', 'en', 'US', 'PM', '#0EA5E9', true, ['podcast', 'audio', 'economy']],
  ['npr-short-wave', 'NPR Short Wave', 'https://feeds.npr.org/510351/podcast.xml', 'podcast', 'Wissenschaft', 'Daily science discoveries and mysteries in 15 minutes.', 'en', 'US', 'SW', '#8B5CF6', false, ['podcast', 'audio', 'science']],
  ['guardian-today-focus', 'Today in Focus (Guardian)', 'https://www.theguardian.com/news/series/todayinfocus/podcast.xml', 'podcast', 'Europa', 'Daily deep-dive news stories from The Guardian.', 'en', 'UK', 'GDN', '#1D4ED8', true, ['podcast', 'audio', 'uk']],
  ['bbc-tech-life', 'BBC Tech Life', 'https://podcasts.files.bbci.co.uk/p002w6r2.rss', 'podcast', 'Technologie', 'How technology is changing life around the world.', 'en', 'UK', 'BBC', '#DC2626', true, ['podcast', 'audio', 'tech']],
  ['bbc-6min-english', 'BBC 6 Minute English', 'https://podcasts.files.bbci.co.uk/p02pc9tn.rss', 'podcast', 'Gesellschaft', 'Short topical discussions from BBC Learning English.', 'en', 'UK', '6M', '#E11D48', false, ['podcast', 'audio', 'english']],
  ['vergecast', 'The Vergecast', 'https://feeds.megaphone.fm/vergecast', 'podcast', 'Technologie', 'Flagship tech, gadgets, and AI podcast from The Verge.', 'en', 'US', 'TV', '#7C3AED', true, ['podcast', 'audio', 'tech', 'ai']],
  ['rfi-francais-facile', 'RFI Journal en français facile', 'https://francaisfacile.rfi.fr/fr/podcasts/journal-en-fran%C3%A7ais-facile/podcast', 'podcast', 'Europa', 'Le journal quotidien de l’actualité internationale en français.', 'fr', 'FR', 'RFI', '#DC2626', true, ['podcast', 'audio', 'france']],
  ['ilpost-scienza', 'Il Post – Ci vuole una scienza', 'https://www.ilpost.it/podcasts/ci-vuole-una-scienza/feed/', 'podcast', 'Wissenschaft', 'Podcast settimanale di scienza e tecnologia del Post.', 'it', 'IT', 'POST', '#2563EB', true, ['podcast', 'audio', 'scienza']],
];

/** Multilingual aliases (other scripts, abbreviations, common misspellings) for search. */
export const SOURCE_ALIASES: Readonly<Record<string, readonly string[]>> = {
  aljazeera: ['الجزيرة', 'Аль-Джазира', 'Αλ Τζαζίρα', 'aljazeera', 'al jazeera', 'jazeera'],
  'aljazeera-yt': ['الجزيرة', 'Аль-Джазира', 'al jazeera video'],
  bbc: ['بي بي سي', 'Би-би-си', 'ΜΠΙ ΜΠΙ ΣΙ', 'british broadcasting'],
  'bbc-sport': ['бибиси спорт'],
  dw: ['دويتشه فيله', 'Дойче Велле', 'deutsche welle', 'dw'],
  'dw-en': ['دويتشه فيله', 'Дойче Велле', 'deutsche welle english'],
  'euronews-en': ['يورونيوز', 'Евроньюс', 'Ευρωνιούζ'],
  'euronews-yt': ['يورونيوز', 'Евроньюс'],
  'france24-en': ['فرانس 24', 'Франс 24', 'france vingt quatre'],
  'france24-fr': ['فرانس 24', 'Франс 24'],
  'nytimes-world': ['nytimes', 'new york times', 'nyt', 'ny times', 'نيويورك تايمز', 'нью йорк таймс'],
  guardian: ['guardian', 'the guardian', 'الغارديان', 'Гардиан'],
  npr: ['national public radio', 'нпр'],
  tagesschau: ['tagesschau', 'тагесшау', 'ταγκεσσάου', 'ard tagesschau'],
  zdfheute: ['zdf', 'zdf heute', 'ЦДФ'],
  deutschlandfunk: ['dlf', 'deutschlandfunk', 'дойчландфунк'],
  spiegel: ['spiegel', 'der spiegel', 'шпигель', 'ديرشبيغل'],
  zeit: ['die zeit', 'zeit online', 'цайт'],
  sueddeutsche: ['sz', 'sueddeutsche', 'sueddeutsche zeitung', 'suddeutsche', 'süddeutsche', 'süddt'],
  faz: ['frankfurter allgemeine', 'faz net', 'ФАЦ'],
  welt: ['die welt', 'welt online'],
  handelsblatt: ['handelsblatt', 'хандельсблатт'],
  nzz: ['neue zuercher zeitung', 'neue zurcher zeitung', 'nzz'],
  srf: ['schweizer radio und fernsehen', 'srf news'],
  orf: ['oesterreichischer rundfunk', 'orf news', 'орф'],
  standard: ['derstandard', 'der standard'],
  heise: ['heise online', 'heise de', 'c t'],
  golem: ['golem de'],
  t3n: ['t3n magazin', 'tedreen'],
  lemonde: ['le monde', 'lemonde', 'ле монд', 'لوموند', 'Λε Μοντ'],
  lefigaro: ['le figaro', 'figaro', 'лe фигаро'],
  liberation: ['liberation', 'libé', 'libe'],
  lesechos: ['les echos', 'lesechos'],
  lequipe: ['l equipe', 'lequipe', 'equipe'],
  elpais: ['el pais', 'elpais', 'эль паис', 'إل بايس'],
  elmundo: ['el mundo', 'elmundo'],
  lavanguardia: ['la vanguardia', 'vanguardia'],
  marca: ['marca deportes'],
  repubblica: ['la repubblica', 'repubblica'],
  corriere: ['corriere della sera', 'corsera', 'corriere'],
  ilsole24ore: ['il sole 24 ore', 'sole 24 ore', 'sole24ore'],
  gazzetta: ['gazzetta dello sport', 'la gazzetta', 'gazza'],
  folha: ['folha de sao paulo', 'folha sp', 'folha'],
  g1: ['globo g1', 'g um'],
  publico: ['publico', 'público'],
  observador: ['observador'],
  hackernews: ['hacker news', 'hn', 'ycombinator', 'y combinator'],
  arstechnica: ['ars technica', 'ars'],
  theverge: ['the verge', 'verge'],
  nasa: ['национальное управление', 'ناسا', 'ΝΑΣΑ'],
  'rfi-fr': ['radio france internationale', 'rfi', 'ррфи', 'إذاعة فرنسا الدولية'],
  rtve: ['radiotelevision espanola', 'rtve es'],
  'kurzgesagt-en': ['kurzgesagt', 'курцгезагт'],
  'kurzgesagt-de': ['kurzgesagt', 'dinge erklaert'],
  'mkbhd-yt': ['mkbhd', 'marques brownlee'],
  'tagesschau-youtube': ['tagesschau youtube'],
};

const catalogSources: NewsSource[] = CATALOG_ENTRIES.map(
  ([id, name, url, format, category, description, language, region, shortCode, accentColor, recommended, tags]) => ({
    id,
    name,
    url,
    format,
    category,
    description,
    language,
    region,
    tags: tags ? [...tags] : undefined,
    aliases: SOURCE_ALIASES[id],
    recommended: Boolean(recommended),
    subscribed: false,
    accentColor,
    shortCode,
  }),
);

export const DEFAULT_SOURCES: NewsSource[] = [
  ...catalogSources,
  ...clipSources.map(source => ({ ...source, aliases: SOURCE_ALIASES[source.id] })),
];

export interface StarterPack {
  id: string;
  language: AppLanguage | 'all';
  label: string;
  subtitle: string;
  sourceIds: readonly string[];
  topics: readonly Exclude<NewsCategory, 'Alle' | 'Für dich'>[];
}

export const STARTER_PACKS: readonly StarterPack[] = [
  {
    id: 'dach-core',
    language: 'de',
    label: 'DACH Kompakt',
    subtitle: 'Tagesschau, ZDF, DLF, SPIEGEL, ZEIT, heise',
    sourceIds: ['tagesschau', 'zdfheute', 'deutschlandfunk', 'spiegel', 'zeit', 'handelsblatt', 'heise'],
    topics: ['Politik', 'Wirtschaft', 'Technologie'],
  },
  {
    id: 'en-global',
    language: 'en',
    label: 'Global English',
    subtitle: 'BBC, The Guardian, NPR, NYT, Euronews, Ars',
    sourceIds: ['bbc', 'guardian', 'npr', 'nytimes-world', 'euronews-en', 'arstechnica', 'nasa'],
    topics: ['Politik', 'Europa', 'Wissenschaft'],
  },
  {
    id: 'fr-essentiel',
    language: 'fr',
    label: 'France & Francophonie',
    subtitle: 'Le Monde, France 24, Franceinfo, Les Échos, RTS',
    sourceIds: ['lemonde', 'france24-fr', 'franceinfo', 'lesechos', 'numerama', 'rts-info'],
    topics: ['Politik', 'Wirtschaft', 'Europa'],
  },
  {
    id: 'es-mundo',
    language: 'es',
    label: 'España & Mundo',
    subtitle: 'El País, BBC Mundo, elDiario.es, RTVE, Xataka',
    sourceIds: ['elpais', 'bbc-mundo', 'eldiario', 'rtve', 'xataka', 'dw-es'],
    topics: ['Politik', 'Europa', 'Technologie'],
  },
  {
    id: 'it-oggi',
    language: 'it',
    label: 'Italia Oggi',
    subtitle: 'ANSA, la Repubblica, Corriere, Il Post, Il Sole 24 Ore',
    sourceIds: ['ansa', 'repubblica', 'corriere', 'ilpost', 'ilsole24ore', 'wired-it'],
    topics: ['Politik', 'Wirtschaft', 'Technologie'],
  },
  {
    id: 'pt-lusofonia',
    language: 'pt',
    label: 'Portugal & Brasil',
    subtitle: 'Público, Observador, Folha, G1, BBC Brasil',
    sourceIds: ['publico', 'observador', 'rtp-noticias', 'folha', 'g1', 'bbc-brasil', 'tecnoblog'],
    topics: ['Politik', 'Gesellschaft', 'Technologie'],
  },
  {
    id: 'tech-ai-global',
    language: 'all',
    label: 'Tech & AI Global',
    subtitle: 'heise, THE DECODER, Hacker News, The Verge, MIT Tech',
    sourceIds: ['heise', 'the-decoder', 'hackernews', 'arstechnica', 'theverge', 'mit-tech', 'netzpolitik'],
    topics: ['Technologie'],
  },
  {
    id: 'science-space',
    language: 'all',
    label: 'Science & Space',
    subtitle: 'NASA, Nature, Spektrum, ScienceDaily, Futura',
    sourceIds: ['nasa', 'nature', 'spektrum', 'sciencedaily', 'futura-sciences'],
    topics: ['Wissenschaft'],
  },
  {
    id: 'clips-dach',
    language: 'de',
    label: 'DACH Videos & Shorts',
    subtitle: 'tagesschau, ZDFheute, SPIEGEL, Quarks, Terra X, c’t 3003',
    sourceIds: ['tagesschau-youtube', 'zdfheute-clips', 'spiegel-yt', 'quarks-clips', 'terrax-clips', 'mrwissen2go-clips', 'ct3003-clips'],
    topics: ['Politik', 'Wissenschaft', 'Technologie'],
  },
  {
    id: 'podcasts-dach',
    language: 'de',
    label: 'DACH Podcasts',
    subtitle: 'Tagesschau 20 Uhr, heute journal, DLF, SRF Echo der Zeit, Lage der Nation',
    sourceIds: [
      'tagesschau-20-audio',
      'tagesschau-100s-audio',
      'zdf-heute-journal-podcast',
      'dlf-nachrichten-audio',
      'dlf-der-tag',
      'srf-echo-der-zeit',
      'lage-der-nation',
      'handelsblatt-today',
    ],
    topics: ['Politik', 'Wirtschaft'],
  },
  {
    id: 'clips-social',
    language: 'all',
    label: 'Global Clips & Shorts',
    subtitle: 'BBC, The Guardian, Vox, Veritasium, Kurzgesagt, MKBHD',
    sourceIds: ['bbc-yt', 'guardian-yt', 'vox-yt', 'veritasium-yt', 'kurzgesagt-en', 'mkbhd-yt', 'nasa-yt'],
    topics: ['Wissenschaft', 'Technologie', 'Gesellschaft'],
  },
  {
    id: 'video-audio',
    language: 'all',
    label: 'Video & Doku',
    subtitle: 'Kurzgesagt, ARTE, Financial Times, Bloomberg, NASA',
    sourceIds: ['kurzgesagt-de', 'kurzgesagt-en', 'arte-fr', 'ft-yt', 'bloomberg-orig', 'nasa-yt', 'mkbhd-yt'],
    topics: ['Wissenschaft', 'Kultur', 'Wirtschaft'],
  },
  {
    id: 'podcasts-daily',
    language: 'all',
    label: 'International Podcasts',
    subtitle: 'NPR Up First, Guardian Today in Focus, BBC Global, Vergecast',
    sourceIds: ['npr-up-first', 'guardian-today-focus', 'bbc-global-podcast', 'npr-planet-money', 'vergecast'],
    topics: ['Politik', 'Wirtschaft', 'Technologie'],
  },
];

export const legacyCatalogUrls: Partial<Record<string, string>> = {
  tagesschau: 'https://www.tagesschau.de/xml/rss2/',
  zdfheute: 'https://www.zdf.de/rss/zdf/nachrichten',
  deutschlandfunk: 'https://www.deutschlandfunk.de/die-nachrichten.353.de.rss',
  handelsblatt: 'https://www.handelsblatt.com/contentexport/feed/schlagzeilen',
  hackernews: 'https://hnrss.org/frontpage.jsonfeed',
  'tagesschau-100s': 'https://www.tagesschau.de/export/video-podcast/webxl/tagesschau-in-100-sekunden/',
  'guardian-today-focus': 'https://www.theguardian.com/news/series/todayinfocus/rss',
  'dlf-kultur': 'https://www.deutschlandfunkkultur.de/kultur-100.rss',
  'rts-info': 'https://www.rts.ch/info/rss/',
  ilpost: 'https://www.ilpost.it/feed/',
  skytg24: 'https://tg24.sky.it/rss/tg24_hp.xml',
};

const PUSH_SOURCE_IDS = new Set([
  'tagesschau', 'zdfheute', 'deutschlandfunk', 'faz', 'spiegel', 'zeit',
  'handelsblatt', 'heise', 'hackernews', 'guardian', 'nasa', 'ntv', 'dw',
]);

export const pushSources = DEFAULT_SOURCES.filter(source => PUSH_SOURCE_IDS.has(source.id));

function normalizeFeedUrl(rawUrl: string): string {
  try {
    return new URL(rawUrl.trim()).href;
  } catch {
    return rawUrl.trim();
  }
}

/**
 * Merges imported OPML or backup sources into existing sources without creating
 * duplicates for known legacy catalog URLs, preserving custom source metadata.
 */
export function mergeImportedSources(previous: NewsSource[], imported: NewsSource[]): NewsSource[] {
  const incoming = new Map<string, NewsSource>();
  for (const source of imported) {
    incoming.set(normalizeFeedUrl(source.url), source);
  }

  const merged = previous.map((source) => {
    const currentKey = normalizeFeedUrl(source.url);
    const legacyUrl = legacyCatalogUrls[source.id];
    const legacyKey = legacyUrl ? normalizeFeedUrl(legacyUrl) : undefined;

    const matched = incoming.get(currentKey) ?? (legacyKey ? incoming.get(legacyKey) : undefined);
    if (matched) {
      incoming.delete(currentKey);
      if (legacyKey) incoming.delete(legacyKey);
      if (source.isCustom) {
        return {
          ...source,
          subscribed: true,
          category: matched.category || source.category,
          language: matched.language || source.language,
          region: matched.region ?? source.region,
          description: matched.description && matched.description !== 'Importierte Quelle' ? matched.description : source.description,
          shortCode: matched.shortCode || source.shortCode,
          accentColor: matched.accentColor || source.accentColor,
        };
      }
      return { ...source, subscribed: true };
    }
    return source;
  });

  return [...merged, ...incoming.values()];
}

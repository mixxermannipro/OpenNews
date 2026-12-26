import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractKeywords,
  inferCategory,
  parseDurationSeconds,
  parseFeedPayload,
  repairTruncatedFeedXml,
  safeIsoDate,
  stripHtml,
  estimateReadingTime,
} from './rssParser';
import type { NewsSource } from '../../types/news';

const mockSource: NewsSource = {
  id: 'tagesschau',
  name: 'Tagesschau',
  url: 'https://www.tagesschau.de/xml/rss2/',
  format: 'rss',
  category: 'Politik',
  description: 'Test',
  language: 'de',
  subscribed: true,
  accentColor: '#3B82F6',
  shortCode: 'TS',
};

test('parses RSS 2.0 XML with media:content image and German entities', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
    <channel>
      <title>Tagesschau</title>
      <item>
        <title>Bundestag beschließt &amp; reformiert Energiegesetz</title>
        <link>https://www.tagesschau.de/inland/test-101.html</link>
        <guid>test-guid-1</guid>
        <pubDate>Thu, 12 Nov 2026 10:00:00 GMT</pubDate>
        <description>&lt;p&gt;Erster Absatz mit wichtigen Informationen über erneuerbare Energien.&lt;/p&gt;</description>
        <media:content url="https://www.tagesschau.de/image/101.jpg" medium="image" />
      </item>
    </channel>
  </rss>`;

  const articles = parseFeedPayload(xml, mockSource);
  assert.equal(articles.length, 1);
  assert.equal(articles[0].title, 'Bundestag beschließt & reformiert Energiegesetz');
  assert.equal(articles[0].imageUrl, 'https://www.tagesschau.de/image/101.jpg');
  assert.equal(articles[0].category, 'Politik');
  assert.ok(articles[0].summary.includes('wichtigen Informationen'));
});

test('parses Atom 1.0 feed with link enclosure video', () => {
  const atom = `<?xml version="1.0" encoding="UTF-8"?>
  <feed xmlns="http://www.w3.org/2005/Atom">
    <title>Heise</title>
    <entry>
      <id>urn:uuid:heise-1</id>
      <title>Neue KI-Chips vorgestellt</title>
      <updated>2026-11-12T12:00:00Z</updated>
      <link rel="alternate" href="https://www.heise.de/news/1.html" />
      <link rel="enclosure" type="video/mp4" href="https://www.heise.de/video/demo.mp4" />
      <summary>Ein Blick auf moderne Halbleiter und Software.</summary>
    </entry>
  </feed>`;

  const atomSource: NewsSource = { ...mockSource, id: 'heise', name: 'heise online', format: 'atom', category: 'Technologie' };
  const articles = parseFeedPayload(atom, atomSource);
  assert.equal(articles.length, 1);
  assert.equal(articles[0].videoUrl, 'https://www.heise.de/video/demo.mp4');
  assert.equal(articles[0].category, 'Technologie');
});

test('parses JSON Feed 1.1 payload', () => {
  const jsonFeed = JSON.stringify({
    version: 'https://jsonfeed.org/version/1.1',
    title: 'Hacker News',
    items: [
      {
        id: 'hn-42',
        url: 'https://news.ycombinator.com/item?id=42',
        title: 'Local AI on Smartphones',
        content_html: '<p>Running fast models locally on mobile devices.</p>',
        date_published: '2026-11-12T11:30:00Z',
        image: 'https://example.com/chip.jpg',
      },
    ],
  });

  const hnSource: NewsSource = { ...mockSource, id: 'hackernews', name: 'Hacker News', format: 'json', category: 'Technologie', language: 'en' };
  const articles = parseFeedPayload(jsonFeed, hnSource);
  assert.equal(articles.length, 1);
  assert.equal(articles[0].title, 'Local AI on Smartphones');
  assert.equal(articles[0].imageUrl, 'https://example.com/chip.jpg');
});

test('stripHtml and estimateReadingTime produce clean outputs', () => {
  const cleaned = stripHtml('<p>Hallo &amp; Welt</p><script>alert(1)</script><p>Zweiter Satz.</p>');
  assert.ok(!cleaned.includes('alert(1)'));
  assert.ok(cleaned.includes('Hallo & Welt'));
  assert.equal(estimateReadingTime('wort '.repeat(360)), 2);
});

test('collects RSS media, resolves relative URLs and removes duplicates and unsafe sources', () => {
  const [article] = parseFeedPayload(`<rss xmlns:media="http://search.yahoo.com/mrss/"><channel><item>
    <title>Medienbeitrag</title><link>https://example.org/news/story</link>
    <enclosure url="../episode.mp3" type="audio/mpeg" />
    <media:group><media:content url="https://example.org/episode.mp3" medium="audio" />
      <media:content url="/video.mp4" medium="video" /><media:content url="/photo.jpg" medium="image" />
    </media:group>
    <description><![CDATA[<p>Ein Artikel mit mehreren Medien.</p>
      <audio><source src="/voice.opus"></audio>
      <video src="javascript:alert(1)"></video>
      <iframe src="https://www.youtube.com/embed/aqz-KE-bpKQ"></iframe>
      <iframe src="https://example.org/youtube.com/embed/aqz-KE-bpKQ"></iframe>
    ]]></description>
  </item></channel></rss>`, mockSource);
  assert.deepEqual(article.media?.map(({ type, url }) => [type, url]), [
    ['audio', 'https://example.org/episode.mp3'],
    ['video', 'https://example.org/video.mp4'],
    ['image', 'https://example.org/photo.jpg'],
    ['audio', 'https://example.org/voice.opus'],
    ['youtube', 'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ'],
  ]);
});

test('collects every Atom enclosure and JSON attachment', () => {
  const [atom] = parseFeedPayload(`<feed><entry><title>Atom</title>
    <link href="https://example.org/article" />
    <link rel="enclosure" href="/cover.jpg" type="image/jpeg" />
    <link rel="enclosure" href="/audio.mp3" type="audio/mpeg" />
    <link rel="enclosure" href="/video.webm" type="video/webm" />
  </entry></feed>`, mockSource);
  assert.deepEqual(atom.media?.map(media => media.type), ['image', 'audio', 'video']);
  assert.equal(atom.imageUrl, 'https://example.org/cover.jpg');
  const [json] = parseFeedPayload(JSON.stringify({ items: [{
    title: 'JSON', url: 'https://example.org/article',
    attachments: [
      null,
      { url: '/one.mp3', mime_type: 'audio/mpeg' },
      { url: '/two.mp3', mime_type: 'audio/mpeg' },
    ],
  }] }), mockSource);
  assert.equal(json.media?.length, 2);
});

test('does not use an untyped video as the article image', () => {
  const [article] = parseFeedPayload(`<rss><channel><item>
    <title>Video</title><media:content url="https://example.org/clip.mp4" />
    <media:thumbnail url="https://example.org/poster.jpg" />
  </item></channel></rss>`, mockSource);
  assert.equal(article.imageUrl, 'https://example.org/poster.jpg');
  assert.equal(article.videoUrl, 'https://example.org/clip.mp4');
});

test('keeps the portrait format for YouTube Shorts and portrait feed videos', () => {
  const xml = `<rss><channel><item><title>Kurznachrichten</title>
    <link>https://www.youtube.com/shorts/abcdefghijk</link>
    <media:content url="https://example.org/clip.mp4" type="video/mp4" width="720" height="1280" />
  </item></channel></rss>`;
  const [article] = parseFeedPayload(xml, mockSource);
  assert.equal(article.media?.find(item => item.type === 'youtube')?.portrait, true);
  assert.equal(article.media?.find(item => item.type === 'video')?.portrait, true);
});

test('decodes hexadecimal entities and keeps unlinked RSS entries distinct', () => {
  const articles = parseFeedPayload('<rss><channel><item><title>Someone&amp;#x27;s report</title></item><item><title>Another report</title></item></channel></rss>', mockSource);
  assert.equal(articles[0].title, "Someone's report");
  assert.notEqual(articles[0].id, articles[1].id);
});

test('parses the thumbnail, description and portrait link from a YouTube channel feed', () => {
  const [article] = parseFeedPayload(`<feed xmlns="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
    <entry><id>yt:video:tLm6NC0tkt0</id><title>Tagesschau Clip</title>
      <link rel="alternate" href="https://www.youtube.com/shorts/tLm6NC0tkt0"/>
      <media:group>
        <media:thumbnail url="https://i.ytimg.com/vi/tLm6NC0tkt0/hqdefault.jpg"/>
        <media:description>Nachrichten im Hochformat</media:description>
      </media:group>
    </entry>
  </feed>`, mockSource);
  assert.equal(article.imageUrl, 'https://i.ytimg.com/vi/tLm6NC0tkt0/hqdefault.jpg');
  assert.equal(article.summary, 'Nachrichten im Hochformat');
  assert.equal(article.media?.find(media => media.type === 'youtube')?.portrait, true);
});

test('prefers a known publisher section and recognizes political titles about athletes', () => {
  assert.equal(inferCategory([{ '#text': 'Sport' }], 'Verein bittet Minister um Unterstützung', '', 'Gesellschaft'), 'Sport');
  assert.equal(inferCategory(undefined, 'Steinmeier-Nachfolge: AfD nominiert Fußballer', 'Der ehemalige Spieler war in der Bundesliga.', 'Gesellschaft'), 'Politik');
  assert.equal(inferCategory('International', 'Tanker kollidiert bei New Orleans', '', 'Europa'), 'Europa');
});

test('strips tracking pixels, 1x1 images, unsafe links and decodes editorial HTML entities', () => {
  const xml = `<rss><channel><item>
    <title>Analyse &mdash; &bdquo;Europa&ldquo; &hellip; 10&euro;</title>
    <link>javascript:alert(1)</link>
    <description><![CDATA[
      <p>Ein wichtiger Beitrag zur europäischen Industriepolitik und neuen Investitionen.</p>
      <img src="https://media.npr.org/include/images/tracking/npr-rss-pixel.png?story=1" width="1" height="1" />
      <img src="https://example.org/hero.jpg" width="1200" height="675" />
    ]]></description>
  </item></channel></rss>`;
  const [article] = parseFeedPayload(xml, mockSource);
  assert.equal(article.title, 'Analyse — „Europa“ … 10€');
  assert.equal(article.link, mockSource.url);
  assert.equal(article.linkIsFeed, true);
  assert.equal(article.imageUrl, 'https://example.org/hero.jpg');
  assert.equal(article.media?.some(item => item.url.includes('npr-rss-pixel')), false);
});

test('prioritizes headline topic over summary mentions and handles German compounds and Sport vs Europa', () => {
  assert.equal(
    inferCategory(undefined, 'In Zagreb dabei - WM-Star Doué vorm Comeback', 'In der Europa League spielt der Klub wieder groß auf.', 'Gesellschaft'),
    'Sport',
  );
  assert.equal(
    inferCategory(undefined, 'Arbeitsmarktpolitik: Warum der Weg zu mehr Tarifverträgen so schwierig ist', 'Eine neue Studie untersucht Löhne.', 'Wirtschaft'),
    'Politik',
  );
  assert.equal(
    inferCategory(undefined, 'Ohne den modernen Homo sapiens wären Neandertaler wohl nicht ausgestorben', 'Vor 40.000 Jahren lebten sie in Europa.', 'Gesellschaft'),
    'Wissenschaft',
  );
  assert.equal(
    inferCategory(undefined, 'Sturmwarnung: Muss die Thanksgiving-Parade in New York auf ihre Riesenballons verzichten?', '', 'Wirtschaft'),
    'Gesellschaft',
  );
});

test('trims trailing punctuation and separators from RSS author names', () => {
  const xml = `<rss xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><item>
    <title>Testmeldung</title>
    <dc:creator>DIE ZEIT: Gesundheit -</dc:creator>
  </item><item>
    <title>Zweite Meldung</title>
    <dc:creator> - </dc:creator>
  </item></channel></rss>`;
  const [first, second] = parseFeedPayload(xml, mockSource);
  assert.equal(first.author, 'DIE ZEIT: Gesundheit');
  assert.equal(second.author, undefined);
});

test('inherits channel itunes:image artwork and parses podcast durations onto articles and enclosures', () => {
  assert.equal(parseDurationSeconds('15:30'), 930);
  assert.equal(parseDurationSeconds('01:02:05'), 3725);
  assert.equal(parseDurationSeconds('842'), 842);
  assert.equal(parseDurationSeconds('invalid'), undefined);

  const xml = `<rss xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"><channel>
    <title>NPR Up First</title>
    <itunes:image href="https://media.npr.org/assets/img/upfirst-cover.jpg" />
    <item>
      <title>Morning Briefing</title>
      <link>https://npr.org/episodes/1</link>
      <enclosure url="https://play.npr.org/ep1.mp3" type="audio/mpeg" />
      <itunes:duration>14:25</itunes:duration>
    </item>
  </channel></rss>`;

  const [episode] = parseFeedPayload(xml, { ...mockSource, id: 'npr-up-first', format: 'podcast' });
  assert.equal(episode.imageUrl, 'https://media.npr.org/assets/img/upfirst-cover.jpg');
  assert.equal(episode.durationSec, 865);
  assert.equal(episode.media?.find(m => m.type === 'audio')?.durationSec, 865);
});

test('repairTruncatedFeedXml cleanly closes oversized truncated RSS feeds at the last complete item', () => {
  const truncated = `<?xml version="1.0"?><rss version="2.0"><channel><title>Big Podcast</title>
    <item><title>Episode 1</title><enclosure url="https://cdn.example/1.mp3" type="audio/mpeg" /><itunes:duration>1800</itunes:duration></item>
    <item><title>Episode 2</title><description>Cut off mid-way`;

  const repaired = repairTruncatedFeedXml(truncated);
  assert.ok(repaired.includes('</channel>') && repaired.endsWith('</rss>'));
  const parsed = parseFeedPayload(repaired, { ...mockSource, id: 'big-pod', format: 'podcast' });
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, 'Episode 1');
  assert.equal(parsed[0].durationSec, 1800);
});

test('parses CET/MEZ/CEST/MESZ and DD.MM.YYYY dates deterministically', () => {
  const xml = `<rss><channel>
    <item>
      <title>Winterzeit Meldung</title>
      <pubDate>Thu, 12 Nov 2026 10:00:00 CET</pubDate>
    </item>
    <item>
      <title>Sommerzeit Meldung</title>
      <pubDate>Thu, 12 Jul 2026 10:00:00 MESZ</pubDate>
    </item>
    <item>
      <title>Deutsches Datum</title>
      <pubDate>12.11.2026 14:30 MEZ</pubDate>
    </item>
  </channel></rss>`;

  const articles = parseFeedPayload(xml, mockSource);
  assert.equal(articles.length, 3);
  assert.equal(articles[0].publishedAt, '2026-11-12T13:30:00.000Z');
  assert.equal(articles[1].publishedAt, '2026-11-12T09:00:00.000Z');
  assert.equal(articles[2].publishedAt, '2026-07-12T08:00:00.000Z');
});

test('preserves escaped code tags without HTML injection and decodes FR/ES/IT/PT entities', () => {
  const cleaned = stripHtml('<p>Nutze &lt;code&gt;x &lt; 5&lt;/code&gt; &eacute;l&egrave;ve &agrave; S&atilde;o Paulo, Espa&ntilde;a &amp; &ccedil;a va &oacute;timo.</p>');
  assert.equal(cleaned, 'Nutze <code>x < 5</code> élève à São Paulo, España & ça va ótimo.');
});

test('detects breaking news across RSS, Atom, JSON and multilingual prefixes, reads RDF channel image and Atom authors, and sorts before slicing 25', () => {
  const rdf = `<?xml version="1.0" encoding="UTF-8"?>
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="http://purl.org/rss/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/">
    <channel>
      <title>DW</title>
      <image><url>https://www.dw.com/logo.png</url></image>
    </channel>
    <item>
      <title>+++ Eilmeldung: Gipfel startet</title>
      <link>https://www.dw.com/de/1</link>
      <dc:date>2026-11-12T10:00:00Z</dc:date>
    </item>
  </rdf:RDF>`;
  const [rdfItem] = parseFeedPayload(rdf, { ...mockSource, id: 'dw', url: 'https://rss.dw.com/rdf/rss-de-all' });
  assert.equal(rdfItem.imageUrl, 'https://www.dw.com/logo.png');
  assert.equal(rdfItem.isBreaking, true);

  const atomEntries = Array.from({ length: 30 }, (_, index) => {
    const day = String(index + 1).padStart(2, '0');
    return `<entry>
      <id>atom-${index + 1}</id>
      <title>${index === 29 ? 'Alerte: Dernière heure' : `Meldung ${index + 1}`}</title>
      <updated>2026-11-${day}T08:00:00Z</updated>
      <link rel="alternate" href="https://example.org/atom/${index + 1}" />
      <author><name>Alice</name></author>
      <author><name>Bob</name></author>
    </entry>`;
  }).join('');
  const atomParsed = parseFeedPayload(`<feed xmlns="http://www.w3.org/2005/Atom">${atomEntries}</feed>`, mockSource);
  assert.equal(atomParsed.length, 25);
  assert.equal(atomParsed[0].title, 'Alerte: Dernière heure');
  assert.equal(atomParsed[0].isBreaking, true);
  assert.equal(atomParsed[0].author, 'Alice, Bob');

  const [jsonItem] = parseFeedPayload(JSON.stringify({
    items: [{
      id: 'j1',
      title: "Ultim'ora: Accordo raggiunto",
      url: 'https://example.org/json/1',
      date_published: '2026-11-12T12:00:00Z',
    }],
  }), mockSource);
  assert.equal(jsonItem.isBreaking, true);
});

test('extractKeywords filters FR/ES/IT/PT stopwords and inferCategory handles multilingual categories without bare euro bias', () => {
  const frKeywords = extractKeywords('Réforme énergétique dans les écoles', 'Pour avec cette mesure tout change');
  assert.ok(!frKeywords.includes('dans') && !frKeywords.includes('pour') && !frKeywords.includes('avec') && !frKeywords.includes('cette'));
  assert.ok(frKeywords.includes('réforme') || frKeywords.includes('énergétique'));

  const esKeywords = extractKeywords('Acuerdo climático para Europa', 'Como pero sobre energía limpia');
  assert.ok(!esKeywords.includes('para') && !esKeywords.includes('como') && !esKeywords.includes('pero'));

  assert.equal(inferCategory('Économie', 'Croissance en hausse', '', 'Politik'), 'Wirtschaft');
  assert.equal(inferCategory('Deportes', 'Partido decisivo', '', 'Politik'), 'Sport');
  assert.equal(inferCategory('', 'Euro 2028 Qualifikation startet im Herbst', 'Fußball-Teams bereiten sich vor', 'Politik'), 'Sport');
});

test('classifies Datenleck as Technologie, Bürgermeisterwahl as Politik, and strips invisible text artifacts', () => {
  assert.equal(
    inferCategory('', 'Massives Datenleck bei Cloud-Anbieter betrifft Millionen Konten', 'Sicherheitsforscher warnen vor Phishing', 'Wirtschaft'),
    'Technologie',
  );
  assert.equal(
    inferCategory('', 'Stichwahl bei der Bürgermeisterwahl in München entschieden', 'Hohe Wahlbeteiligung am Sonntag', 'Kultur'),
    'Politik',
  );
  assert.equal(
    inferCategory('', 'Claude Duet startet in 153 Ländern, Europa muss noch warten', 'Neues KI-Angebot startet weltweit', 'Technologie'),
    'Technologie',
  );
  assert.equal(
    stripHtml('<p>[AUDIO] Ge\u00adsetz\u200b zur Reform , jetzt aktiv .</p>'),
    'Gesetz zur Reform, jetzt aktiv.',
  );
});

test('parses Podcasting 2.0 chapters tag with default type and array fallback', () => {
  const xml = `<rss xmlns:podcast="https://podcastindex.org/namespace/1.0"><channel>
    <item>
      <title>Episode with chapters</title>
      <link>https://example.org/episodes/1</link>
      <enclosure url="https://cdn.example.org/ep1.mp3" type="audio/mpeg" />
      <podcast:chapters url="https://cdn.example.org/ep1-chapters.json" type="application/json+chapters" />
    </item>
    <item>
      <title>Episode without type</title>
      <link>https://example.org/episodes/2</link>
      <podcast:chapters url="https://cdn.example.org/ep2-chapters.json" />
    </item>
    <item>
      <title>Episode with array chapters</title>
      <link>https://example.org/episodes/3</link>
      <podcast:chapters url="http://insecure.example.org/ch.json" type="application/json+chapters" />
      <podcast:chapters url="https://cdn.example.org/ep3-chapters.json" type="application/json+chapters; charset=utf-8" />
    </item>
  </channel></rss>`;

  const articles = parseFeedPayload(xml, { ...mockSource, id: 'pod-ch', format: 'podcast' });
  const byTitle = new Map(articles.map((article) => [article.title, article]));

  assert.deepEqual(byTitle.get('Episode with chapters')?.chapters, {
    url: 'https://cdn.example.org/ep1-chapters.json',
    type: 'application/json+chapters',
  });
  assert.deepEqual(byTitle.get('Episode without type')?.chapters, {
    url: 'https://cdn.example.org/ep2-chapters.json',
    type: 'application/json+chapters',
  });
  assert.deepEqual(byTitle.get('Episode with array chapters')?.chapters, {
    url: 'https://cdn.example.org/ep3-chapters.json',
    type: 'application/json+chapters',
  });
});

test('drops unsafe Podcasting 2.0 chapters URLs', () => {
  const xml = `<rss xmlns:podcast="https://podcastindex.org/namespace/1.0"><channel>
    <item>
      <title>HTTP chapters</title>
      <podcast:chapters url="http://cdn.example.org/chapters.json" type="application/json+chapters" />
    </item>
    <item>
      <title>JavaScript chapters</title>
      <podcast:chapters url="javascript:alert(1)" type="application/json+chapters" />
    </item>
    <item>
      <title>Private IP chapters</title>
      <podcast:chapters url="https://192.168.1.1/chapters.json" type="application/json+chapters" />
    </item>
    <item>
      <title>Loopback chapters</title>
      <podcast:chapters url="https://localhost/chapters.json" type="application/json+chapters" />
    </item>
    <item>
      <title>Empty chapters</title>
      <podcast:chapters url="" type="application/json+chapters" />
    </item>
  </channel></rss>`;

  const articles = parseFeedPayload(xml, { ...mockSource, id: 'pod-unsafe', format: 'podcast' });
  assert.equal(articles.length, 5);
  for (const article of articles) {
    assert.equal(article.chapters, undefined, `Expected chapters to be undefined for "${article.title}"`);
  }
});

test('parses localized FR, ES, IT, and PT feed dates to exact UTC ISO timestamps without now fallback', () => {
  const sentinel = '1970-01-01T00:00:00.000Z';
  // French (with diacritic, abbreviated month, weekday, and CET)
  assert.equal(safeIsoDate('14 février 2026 09:30 CET', sentinel), '2026-02-14T08:30:00.000Z');
  assert.equal(safeIsoDate('lun., 1er août 2026 à 14h15 CEST', sentinel), '2026-08-01T12:15:00.000Z');
  // Spanish (with "de" connectors and numeric offset)
  assert.equal(safeIsoDate('15 de octubre de 2026 16:45 +0200', sentinel), '2026-10-15T14:45:00.000Z');
  assert.equal(safeIsoDate('3 dic. 2026 10:00 UTC', sentinel), '2026-12-03T10:00:00.000Z');
  // Italian (full and abbreviated months)
  assert.equal(safeIsoDate('18 gennaio 2026 08:20 CET', sentinel), '2026-01-18T07:20:00.000Z');
  assert.equal(safeIsoDate('22 ott 2026 19:00 CEST', sentinel), '2026-10-22T17:00:00.000Z');
  // Portuguese (with "de" connectors, ç diacritic, WET/WEST)
  assert.equal(safeIsoDate('20 de março de 2026 12:00 WET', sentinel), '2026-03-20T12:00:00.000Z');
  assert.equal(safeIsoDate('5 dez. 2026 21:30 GMT', sentinel), '2026-12-05T21:30:00.000Z');
  // Invalid calendar day still falls back
  assert.equal(safeIsoDate('31 février 2026 09:30 CET', sentinel), sentinel);
});

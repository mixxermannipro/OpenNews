export interface ExtractedBlock {
  text: string;
  isHeading: boolean;
}

export interface CleanArticleResult {
  paragraphs: string[];
  headingIndexes: number[];
  blockedWall?: boolean;
}

/**
 * Strips heavy non-editorial markup before JSDOM parsing to cut CPU/RAM usage
 * and avoid parsing inline scripts, stylesheets, templates, and inline SVGs.
 */
export function preStripHtml(html: string): string {
  if (!html) return '';
  let out = html;
  for (let prev = ''; prev !== out; ) {
    prev = out;
    out = out
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<(script|style|noscript|template|svg)\b[^>]*>[\s\S]*?<\/\1\s*[^>]*>/gi, '');
  }
  return out;
}

function fixSplitDropCap(text: string): string {
  if (/^[B-DF-HJ-NP-TVWZÄÖÜ]\s+[a-zäöüß]{2,}/u.test(text)) {
    return text.replace(/^([B-DF-HJ-NP-TVWZÄÖÜ])\s+([a-zäöüß]{2,})/u, '$1$2');
  }
  if (/^A\s+(?:ls|m|n|b|uch|uf|us|ber|lle[nsmr]?|nders|ngesichts|nfangs|ktuell|ller)\b/.test(text)) {
    return text.replace(/^A\s+/, 'A');
  }
  if (/^I\s+(?:n|m|st|hr[emns]?|ch|mmer|nzwischen|nsbesondere|ndem)\b/.test(text)) {
    return text.replace(/^I\s+/, 'I');
  }
  return text;
}

const CONSENT_WALL_PATTERNS: RegExp[] = [
  /\baccept cookies\b/i,
  /\bconsent is not possible inside an iframe\b/i,
  /\bvisit golem\.de as usual\b/i,
  /\bsubscribe to golem pur\b/i,
  /\bprecise geolocation data\b/i,
  /\bstore and\/or access information on a device\b/i,
  /\bpersonalised advertising and content\b/i,
  /\bSie entscheiden darüber, wie Sie unsere Inhalte nutzen wollen\b/i,
  /\bBitte deaktivieren Sie sämtliche Hard- und Software-Komponenten\b/i,
  /\bSie haben ein PUR-Abo\b/i,
  /\bMit dem PUR-Abo lesen Sie\b/i,
  /\bWillkommen bei DER STANDARD\b/i,
  /\bplease disable your ad\s?blocker\b/i,
  /\badblocker deaktivieren\b/i,
  /\bplease enable (?:javascript|cookies)\b/i,
  /\bchecking your browser before accessing\b/i,
  /^Cookies zustimmen$/i,
  /\bwie gewohnt mit Werbung und Tracking\b/i,
  /\bDie Zustimmung in einem iFrame ist nicht möglich\b/i,
  /\bDer Zustimmungs-Dialog konnte nicht korrekt geladen werden\b/i,
  /\b(?:accepter tous les cookies|accepter et continuer|g[eé]rer mes choix|vos choix concernant les cookies)\b/i,
  /\b(?:aceptar todas las cookies|aceptar y continuar|configurar cookies|gestionar preferencias de cookies)\b/i,
  /\b(?:accetta tutti i cookie|accetta e continua|gestisci le preferenze|informativa sui cookie)\b/i,
  /\b(?:aceitar todos os cookies|aceitar e continuar|gerenciar prefer[eê]ncias|gerir prefer[eê]ncias)\b/i,
  /\bGolem pur\b/i,
  /\bohne Analyse- und Werbecookies nutzen\b/i,
  /\bCookies, Geräte-Kennungen oder andere Informationen auf Ihrem Gerät gespeichert oder abgerufen werden\b/i,
  /\bAnzeigen und Inhalte können basierend auf einem Profil personalisiert werden\b/i,
  /\bgenaue Standortdaten verarbeitet werden\b/i,
  /\bCookies & Tracking\b/i,
  /\bBereits Pur-Leser\b/i,
  /\bMöglichkeit zum Widerruf finden Sie in unserer Datenschutzerklärung\b/i,
];

const SINGLE_LINE_NOISE_PATTERNS: RegExp[] = [
  /^\d{1,2}:\d{2}(?::\d{2})?(?:\s*\/\s*\d{1,2}:\d{2}(?::\d{2})?)?$/,
  /^(?:Audio|Video|Livestream|Clip|Sendung)\s*(?:[:|·•–-]\s*)?(?:\d{1,2}:\d{2}|\d+\s*Min\.?)(?:\s*.*)?$/i,
  /^(?:Audio|Video)\s+(?:herunterladen|abspielen|anhören|ansehen|starten)\b.{0,80}$/i,
  /^[/|·•–—]+$/,
  /^(?:Stand|Aktualisiert|Update|Updated|Veröffentlicht|Published|Online seit|Erstellt)(?:\s*:|\s+am)?\s+(?=.*(?:\d|heute|gestern|Uhr))(?:(?![.!?]\s+\p{Lu}).){1,75}$/iu,
  /^\d{1,2}\.\d{1,2}\.\d{2,4}(?:[\s,|–-]+\d{1,2}[:.]\d{2}(?:\s*Uhr)?)?$/i,
  /^(?:vor\s+\d+\s+(?:Sekunden?|Minuten?|Stunden?|Tagen?)|\d+\s+(?:seconds?|minutes?|hours?|days?)\s+ago)$/i,
  /^(?:Über dieses Thema berichtete|Dieses Thema im Programm|Sendung\s*:|Quelle\s*:|Bildrechte\s*:|Bearbeitung\s*:|Redaktion\s*:).{0,180}$/i,
  /^(?:Mit Informationen von|Mit Material von|Unter Mitarbeit von|Quelle(?:n)?:\s*(?:dpa|afp|reuters|rtr|epd|kna|sid|ard|zdf|dlf)).{0,120}$/i,
  /^(?:Hören Sie hier|Sehen Sie hier|Hier finden Sie|Zurück zur Übersicht|Alle Meldungen im Überblick|Mehr im Ticker)\b.{0,90}$/i,
  /^(?:Foto|Fotos|Bild|Bilder|Quelle|Quellen|Grafik|Illustration|Video|Archivbild|Symbolbild|Beitragsbild|Image source|Image caption|Photo|Photo credit|Credit|Credits|Picture|Bildnachweis)\s*[:,-]\s*.{0,160}$/i,
  /^[^.!?]{2,95}\/(?:Getty Images|AFP|AP|Reuters|dpa|imago(?:\s+images)?|epa|KEYSTONE|Picture Alliance|Shutterstock|Alamy|iStock|ullstein bild)(?:[^.!?]{0,65})$/i,
  /^Dieser Ausdruck wurde am .+ erstellt und ist ausschließlich für den persönlichen Gebrauch lizenziert/i,
  /^Nicht alle Bilder konnten vollständig geladen werden\.\s*Bitte schließen Sie die Druckvorschau/i,
  /^Alle Rechte vorbehalten\.?(?:\s*©.*)?$/i,
  /^(?:Jetzt Artikel freischalten|Wöchentlich den SPIEGEL als E-Paper lesen|Sie haben bereits ein Digital-Abo|Laufzeit \d+ Wochen|Danach \d+[,.]\d+\s*€|Jederzeit kündbar|SPIEGEL\+ testen|Jetzt kostenlos testen|Zum Abo|Abo abschließen|Bereits Abonnent\??)/i,
  /^(?:Willkommen bei DER STANDARD|Sie entscheiden darüber, wie Sie unsere Inhalte nutzen wollen|Bitte deaktivieren Sie sämtliche Hard- und Software-Komponenten|Sie haben ein PUR-Abo\??|Mit dem PUR-Abo lesen Sie|Zustimmen und weiterlesen)/i,
  /^(?:3 Monate für nur \d+\s*Euro|wochentaz ausprobieren|Mit Zukunftsteil|Mit Regionalteil|taz unterstützen|Jetzt abonnieren|Newsletter abonnieren|Zum Newsletter)/i,
  /^(?:Klicken Sie hier, um sich Artikel von .+ in der Google-Suche bevorzugt anzeigen zu lassen\.?|Jetzt aktivieren|Google)$/i,
  /^Follow topics and authors from this story to see more like this/i,
  /^(?:Mehr laden|TickarooLive Blog Software|Live Blog Software|Kommentare laden|Kommentare anzeigen|Leserkommentare|Artikel teilen|Teilen|Drucken|Merken|Anhören|Vorlesen|Zur Startseite|Zum Seitenanfang|Lesedauer:?\s*\d+\s*Min\.?)$/i,
  /^(?:IT BOLTWISE\b|Presseportal\s+Direkt hier lesen!?|STELLENMARKT\b|Expertentesten\.de\b|Anzeige\b|Werbung\b|Sponsored\b|Verlagsangebot\b|Partnerangebot\b)/i,
  /^(?:dpa|afp|rtr|reuters|sid|kna|epd|apa|sda|red|taz|faz|sz|welt|zeit|ntv|orf|srf|lby|lsw|lnw)$/i,
  /^(?:dpa|afp|rtr|reuters|epd|kna)(?:\/[a-zäöü]{2,8})+$/i,
];

const TRAILING_SECTION_CUTOFF =
  /^(?:Weitere empfehlenswerte Artikel|Weitere Deals\b|Weitere Artikel\b|Mehr zum Thema\b|Dieses Thema im Programm\b|Über dieses Thema berichtete\b|Das könnte Sie auch interessieren\b|Lesen Sie auch\b|Empfehlungen der Redaktion\b|Beliebte Artikel\b|Meistgelesen\b|Verwandte Artikel\b|Related (?:Stories|Articles|Topics)\b|More from \b|Recommended for you\b|Partnerangebote\b|Verlagsangebote\b|Anzeigen\b)/i;

const BREADCRUMB_ROOTS = new Set([
  'startseite',
  'home',
  'nachrichten',
  'news',
  'übersicht',
  'ressorts',
  'aktuell',
  'top-themen',
]);

function normalizeCompare(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function isSameTitle(candidate: string, title?: string): boolean {
  if (!title) return false;
  const a = normalizeCompare(candidate);
  const b = normalizeCompare(title);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= 24 && b.length >= 24 && (a.includes(b) || b.includes(a))) {
    const ratio = Math.min(a.length, b.length) / Math.max(a.length, b.length);
    return ratio >= 0.72;
  }
  return false;
}

function isConsentWallLine(text: string): boolean {
  return CONSENT_WALL_PATTERNS.some(pattern => pattern.test(text));
}

function isNoiseBlock(text: string, isHeading: boolean): boolean {
  if (!text) return true;
  if (isConsentWallLine(text)) return true;
  if (SINGLE_LINE_NOISE_PATTERNS.some(pattern => pattern.test(text))) return true;
  if (!isHeading && text.length < 110 && /^By\s+\p{Lu}[\p{L}\s.,'-]+\bBBC\b/u.test(text)) return true;
  if (!isHeading && text.length <= 5 && !/[.!?]$/.test(text)) return true;
  return false;
}

export function cleanExtractedBlocks(
  rawBlocks: ExtractedBlock[],
  options: { title?: string } = {},
): CleanArticleResult {
  if (!rawBlocks.length) return { paragraphs: [], headingIndexes: [] };

  let wallHits = 0;
  let nonWallProseChars = 0;
  let nonWallProseCount = 0;
  for (const block of rawBlocks) {
    const text = block.text
      .replace(/[\u00ad\u200b-\u200d\ufeff]/g, '')
      .replace(/\u00a0/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text) continue;
    if (isConsentWallLine(text)) {
      wallHits++;
    } else if (!block.isHeading && text.length >= 60 && !isNoiseBlock(text, false)) {
      nonWallProseChars += text.length;
      nonWallProseCount++;
    }
  }
  if (wallHits >= 2 && (nonWallProseChars < 160 || nonWallProseCount < 2)) {
    return { paragraphs: [], headingIndexes: [], blockedWall: true };
  }

  const filtered: ExtractedBlock[] = [];
  let proseSeen = 0;

  for (const raw of rawBlocks) {
    const text = fixSplitDropCap(
      raw.text
        .replace(/[\u00ad\u200b-\u200d\ufeff]/g, '')
        .replace(/\u00a0/g, ' ')
        .replace(/\s+/g, ' ')
        .replace(/\s+([,.;:!?])/g, '$1')
        .trim(),
    );
    if (!text) continue;

    if (proseSeen >= 2 && text.length <= 120 && TRAILING_SECTION_CUTOFF.test(text)) {
      break;
    }
    if (isNoiseBlock(text, raw.isHeading)) continue;

    filtered.push({ text, isHeading: raw.isHeading });
    if (!raw.isHeading && text.length >= 50) proseSeen++;
  }

  let start = 0;
  if (start < filtered.length && BREADCRUMB_ROOTS.has(normalizeCompare(filtered[start].text))) {
    start++;
    let skippedSections = 0;
    while (
      start < filtered.length
      && skippedSections < 5
      && filtered[start].text.length <= 36
      && !/[.!?]$/.test(filtered[start].text)
      && filtered[start].text.split(/\s+/).length <= 4
    ) {
      start++;
      skippedSections++;
    }
  }

  while (start < filtered.length && start < 4) {
    const current = filtered[start];
    if (isSameTitle(current.text, options.title)) {
      start++;
      continue;
    }
    if (
      start + 1 < filtered.length
      && current.text.length <= 45
      && !/[.!?]$/.test(current.text)
      && isSameTitle(filtered[start + 1].text, options.title)
    ) {
      start += 2;
      continue;
    }
    break;
  }

  const paragraphs: string[] = [];
  const headingIndexes: number[] = [];
  const seenLongBlocks = new Set<string>();
  let prevNorm = '';

  for (let i = start; i < filtered.length; i++) {
    const { text, isHeading } = filtered[i];
    const norm = normalizeCompare(text);
    if (!norm) continue;

    if (norm === prevNorm) {
      if (isHeading && paragraphs.length > 0 && !headingIndexes.includes(paragraphs.length - 1)) {
        headingIndexes.push(paragraphs.length - 1);
      }
      continue;
    }

    if (norm.length >= 45 && seenLongBlocks.has(norm)) continue;
    if (norm.length >= 45) seenLongBlocks.add(norm);

    if (isHeading) headingIndexes.push(paragraphs.length);
    paragraphs.push(text);
    prevNorm = norm;
  }

  while (paragraphs.length > 0) {
    const lastIdx = paragraphs.length - 1;
    const lastText = paragraphs[lastIdx];
    const isLastHeading = headingIndexes.includes(lastIdx);
    const isBareTeaser = /lesen Sie hier:\s*$/i.test(lastText) || /^(?:Mehr dazu|Weiterlesen|Read more)\b.{0,40}$/i.test(lastText);
    if (isLastHeading || isBareTeaser) {
      paragraphs.pop();
      if (isLastHeading) headingIndexes.pop();
    } else {
      break;
    }
  }

  return { paragraphs, headingIndexes };
}

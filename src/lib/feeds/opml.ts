import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { publicHttpUrl } from '../api/publicHttpUrl';
import type { AppLanguage, FeedFormat, NewsCategory, NewsSource } from '../../types/news';

const VALID_CATEGORIES = new Set<Exclude<NewsCategory, 'Alle' | 'Für dich'>>([
  'Politik', 'Wirtschaft', 'Technologie', 'Wissenschaft', 'Europa', 'Gesellschaft', 'Kultur', 'Sport',
]);
const VALID_LANGUAGES = new Set<AppLanguage>(['de', 'en', 'fr', 'es', 'it', 'pt']);

const REGION_TO_LANG: Record<string, AppLanguage> = {
  DE: 'de', AT: 'de',
  FR: 'fr',
  ES: 'es', MX: 'es', AR: 'es', CO: 'es', CL: 'es',
  IT: 'it',
  PT: 'pt', BR: 'pt',
  UK: 'en', GB: 'en', US: 'en', AU: 'en', IE: 'en', NZ: 'en',
};

const TLD_TO_LANG: Record<string, AppLanguage> = {
  de: 'de', at: 'de',
  fr: 'fr',
  es: 'es', mx: 'es', ar: 'es',
  it: 'it',
  pt: 'pt', br: 'pt',
  uk: 'en', us: 'en', au: 'en', ie: 'en', nz: 'en',
};

function inferOpmlLanguage(rawLang: string, url: string, rawRegion: string): AppLanguage {
  const normalizedLang = rawLang.trim().toLowerCase().replace('_', '-');
  if (VALID_LANGUAGES.has(normalizedLang as AppLanguage)) return normalizedLang as AppLanguage;
  const langPrefix = normalizedLang.split('-')[0];
  if (VALID_LANGUAGES.has(langPrefix as AppLanguage)) return langPrefix as AppLanguage;
  if (rawRegion && REGION_TO_LANG[rawRegion]) return REGION_TO_LANG[rawRegion];
  try {
    const hostname = new URL(url).hostname.toLowerCase().replace(/\.$/, '');
    const tld = hostname.split('.').pop();
    if (tld && TLD_TO_LANG[tld]) return TLD_TO_LANG[tld];
  } catch {
    // Ignore malformed URLs (already validated via publicHttpUrl)
  }
  return 'en';
}

const escapeAttribute = (value: string) => value.replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
})[char]!);

export function exportOpml(sources: NewsSource[]): string {
  const outlines = sources.filter(source => source.subscribed).map(source => {
    const attrs = [
      `text="${escapeAttribute(source.name)}"`,
      `type="${source.format}"`,
      `xmlUrl="${escapeAttribute(source.url)}"`,
      `category="${escapeAttribute(source.category)}"`,
      `language="${escapeAttribute(source.language)}"`,
    ];
    if (source.region) attrs.push(`region="${escapeAttribute(source.region)}"`);
    return `    <outline ${attrs.join(' ')}/>`;
  });
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<opml version="2.0">', '  <head><title>OpenNews</title></head>', '  <body>', ...outlines, '  </body>', '</opml>'].join('\n');
}

interface Outline {
  outline?: Outline | Outline[];
  '@_xmlUrl'?: string;
  '@_text'?: string;
  '@_title'?: string;
  '@_type'?: string;
  '@_category'?: string;
  '@_language'?: string;
  '@_region'?: string;
}

export function importOpml(text: string): NewsSource[] {
  if (text.length > 1_000_000 || /<!DOCTYPE|<!ENTITY/i.test(text) || XMLValidator.validate(text) !== true) {
    throw new Error('Ungültige OPML-Datei.');
  }
  const body = new XMLParser({ ignoreAttributes: false }).parse(text)?.opml?.body as Outline | '' | undefined;
  if (body === undefined) throw new Error('Die Datei enthält keine OPML-Quellenliste.');
  const sources = new Map<string, NewsSource>();
  const queue: Outline[] = body ? [body] : [];
  const formats: FeedFormat[] = ['rss', 'atom', 'json', 'opendata', 'podcast'];
  while (queue.length) {
    const item = queue.pop();
    if (!item || typeof item !== 'object') continue;
    if (item.outline) queue.push(...(Array.isArray(item.outline) ? [...item.outline].reverse() : [item.outline]));
    const url = typeof item['@_xmlUrl'] === 'string' ? publicHttpUrl(item['@_xmlUrl']) : null;
    if (!url || sources.has(url)) continue;
    const name = (item['@_title'] || item['@_text'] || new URL(url).hostname).slice(0, 100);
    const type = item['@_type'] as FeedFormat;
    const rawCat = typeof item['@_category'] === 'string' ? item['@_category'].trim() : '';
    const category = VALID_CATEGORIES.has(rawCat as Exclude<NewsCategory, 'Alle' | 'Für dich'>)
      ? (rawCat as Exclude<NewsCategory, 'Alle' | 'Für dich'>)
      : 'Gesellschaft';
    const rawRegion = typeof item['@_region'] === 'string' ? item['@_region'].trim().toUpperCase().slice(0, 8) : '';
    const rawLang = typeof item['@_language'] === 'string' ? item['@_language'] : '';
    const language = inferOpmlLanguage(rawLang, url, rawRegion);
    sources.set(url, {
      id: `opml:${url}`,
      name,
      url,
      format: formats.includes(type) ? type : 'rss',
      category,
      description: 'Importierte Quelle',
      subscribed: true,
      isCustom: true,
      language,
      ...(rawRegion ? { region: rawRegion } : {}),
      accentColor: '#52525B',
      shortCode: name.slice(0, 3).toUpperCase(),
    });
    if (sources.size >= 500) throw new Error('Die OPML-Datei enthält zu viele Quellen.');
  }
  return [...sources.values()];
}

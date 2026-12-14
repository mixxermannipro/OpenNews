import { contentUrlKey } from './contentIdentity';
import type { NewsArticle, NewsSource, PersonalizationProfile } from '../types/news';
import { diversifyArticles, rankArticlesForYou, type ScoredArticle } from './personalization';
import { isFreeOpenSource, isLikelyPaywalledArticle } from './publisherPolicy';
import { normalizeRegionCode, type UserRegion } from './regionFormat';
import { clusterStories } from './storyClusters';
import type { HomeTab, Retention } from './preferences';

export const DAY_MS = 24 * 60 * 60 * 1000;
const CLOCK_SKEW_MS = 5 * 60_000;
const CACHE_LIMIT = 420;
const PUBLIC_NEWS = new Set<NewsArticle['category']>(['Politik', 'Europa', 'Wirtschaft', 'Wissenschaft']);
const TEASER = /^(?:das (?:glaubst|glauben) (?:du|sie) nie|(?:du wirst|sie werden) nicht glauben|was dann geschah|unglaublich(?:er|e|es)?|schock(?:-|\s)|you won['’]?t believe|what happened next|shocking:|vous n['’]allez pas croire|ce qui s['’]est passé ensuite|no vas a creer|lo que pasó después|non crederai|você não vai acreditar)\b/iu;
const ADVERTORIAL = /^(?:anzeige|werbung|sponsored|promotion|partnerbeitrag|advertorial|publi-?r[eé]dactionnel|publicit[eé]|contenu sponsoris[eé]|contenido patrocinado|publicidad|contenuto sponsorizzato|pubblicit[aà]|conte[uú]do patrocinado|publicidade)\s*[:|\-–—]/iu;
const PROMO_NOISE = /\b(?:black[- ]friday[- ]deals?|cyber[- ]monday|top[- ]deals?|schnäppchen|rabatt[- ]check|gutschein(?:e|code)?|besten deals|bei amazon|kreuzworträtsel|sudoku|horoskop|gewinnspiel|bons? plans?|code promo|chollos?|c[oó]digos? de descuento|mejores ofertas|offerte amazon|codici sconto|cupons? de desconto|horoscope|hor[oó]scopo|oroscopo|mots crois[eé]s|crucigrama|parole crociate|palavras cruzadas)\b|^(?:ein\s+)?quiz\b|^hier\s+(?:die\s+neue\s+folge|live|im\s+stream|sehen)\b/iu;
const BROADCASTER_SELF_PROMO = /\b(?:in eigener sache|programmhinweis|sendung verpasst|jetzt im livestream|im livestream ab|ard[- ]mediathek|zdf[- ]mediathek|zdf[- ]nachrichtenstudio|entdecken sie (?:das|die|unser|unsere) .*(?:studio|nachrichtenstudio|mediathek|angebot|redaktion|programm|app)|(?:dlf|tagesschau|zdfheute|heute|br24|wdr|ndr|swr|mdr|rbb|hr|sr|orf|srf)[- ]app|unsere neue app|unser newsletter|jetzt abonnieren|podcast-?tipp|tv-?tipp|stream-?tipp|neue folge(?:n)? (?:von|des|der)|alle sendungen|zum nachhören|zum nachsehen)\b|^(?:tagesschau|tagesthemen|heute journal|heute-show|nachtmagazin|mittagsmagazin|morgenmagazin)\s+(?:vom|um|in\s+100\s+sek)\b/iu;
const SOFT_CURIOSITY_TOPIC = /\b(?:kurios(?:es|e|er)?|skurril(?:es|e|er)?|glosse|rezept(?:e|idee)?|kochtipp|backtipp|ausflugstipp|reisetipp|kino-?tipp|serien-?tipp|dschungelcamp|promi(?:s|news)?|royals?|klatsch|sternzeichen|lebenshilfe|partnerschaftstipps|abnehmen|fitness-?tipp|bestenliste|im test:|was tun gegen|so gelingt|warum wir .* sollten|rätsel der woche|lonely monkey|viral fame|astronomy picture of the day)\b|^apod:/iu;
const PREVIEW_CUES = /\b(?:vorschau|ausblick|vorfreude|countdown|terminplan|spielplan|kalender|was .* (?:erwartet|bringt)|darauf freuen|schon jetzt planen)\b/iu;
const LIVEBLOG = /\b(?:liveblog|liveticker|business-ticker|newsblog)\b/i;

export type HomeRegionFilter = 'Deutschland' | 'Bayern';

const BAYERN_MATCH_RE = /\b(?:bayern|bayerisch[\p{L}]*|freistaat|münchen|münchner|muenchen|nürnberg|augsburg|regensburg|würzburg|ingolstadt|erlangen|fürth|bamberg|passau|rosenheim|landshut|kempten|allgäu|franken|oberfranken|mittelfranken|unterfranken|oberbayern|niederbayern|oberpfalz|schwaben|söder|aiwanger|csu|bayerischer landtag|staatsregierung|br24|oktoberfest|wiesn)\b|\/(?:bayern|muenchen|nuernberg|franken)\//iu;
const DEUTSCHLAND_MATCH_RE = /\b(?:deutschland|deutsch(?:e|er|en|es)|bundestag|bundesrat|bundesregierung|bundeskanzler(?:in|amt)?|bundespräsident|bundeswehr|bundesverfassungsgericht|bundesbank|bundesagentur|bundesländer|berlin|ampel|cdu|csu|spd|grüne|fdp|afd|bsw|linke|merz|scholz|pistorius|klingbeil|habeck|weidel|lindner|baerbock|steinmeier|söder|bürgergeld|deutschlandticket|mindestlohn|rentenpaket|deutsche bahn|nordrhein-westfalen|nrw|baden-württemberg|bayern|hessen|sachsen|niedersachsen|hamburg|bremen|brandenburg|thüringen|rheinland-pfalz|schleswig-holstein|saarland|mecklenburg-vorpommern|sachsen-anhalt|frankfurt|köln|stuttgart|düsseldorf|leipzig|dresden|hannover|münchen)\b|\/(?:inland|deutschland|politik\/deutschland)\//iu;

const REGION_KEYWORD_PATTERNS: Partial<Record<UserRegion, RegExp>> = {
  DE: DEUTSCHLAND_MATCH_RE,
  AT: /\b(?:österreich|oesterreich|wien|graz|linz|salzburg|innsbruck|klagenfurt|vorarlberg|tirol|steiermark|kärnten|burgenland|niederösterreich|oberösterreich|nationalrat|hofburg|orf|derstandard)\b|\/oesterreich\//iu,
  CH: /\b(?:schweiz|schweizer[\p{L}]*|suisse|svizzera|zürich|zuerich|genf|basel|bern|lausanne|luzern|lugano|bundesrat|nationalrat|ständerat|srf|nzz|rts)\b|\/(?:schweiz|suisse)\//iu,
  UK: /\b(?:britain|british|uk|united kingdom|england|scotland|wales|northern ireland|london|westminster|downing street|nhs|bbc|guardian)\b|\/uk-news\//iu,
  US: /\b(?:united states|u\.s\.|usa|america|american|washington|white house|congress|senate|pentagon|california|new york|texas|florida|npr|federal reserve)\b|\/us-news\//iu,
  FR: /\b(?:france|français[\p{L}]*|paris|lyon|marseille|élysée|matignon|assemblée nationale|sénat|macron|lemonde|franceinfo)\b|\/france\//iu,
  ES: /\b(?:españa|espana|español[\p{L}]*|madrid|barcelona|sevilla|valencia|congreso|moncloa|elpais|eldiario)\b|\/espana\//iu,
  IT: /\b(?:italia|italian[oaie]|roma|milano|napoli|torino|palazzo chigi|parlamento|ansa|repubblica|corriere)\b|\/italia\//iu,
  PT: /\b(?:portugal|portugu[eê]s[\p{L}]*|lisboa|porto|coimbra|assembleia da república|publico|rtp)\b|\/portugal\//iu,
  BR: /\b(?:brasil|brasileir[\p{L}]*|brasília|são paulo|rio de janeiro|congresso|planalto|folha|g1)\b|\/brasil\//iu,
};

export function matchesHomeRegionFilter(
  article: Pick<NewsArticle, 'title' | 'summary' | 'link' | 'keywords' | 'sourceId' | 'sourceName'>,
  region: HomeRegionFilter,
): boolean {
  const hay = `${article.title} ${article.summary} ${(article.keywords ?? []).join(' ')} ${article.link}`;
  if (region === 'Bayern') {
    if (article.sourceId.startsWith('br24')) return true;
    return BAYERN_MATCH_RE.test(hay);
  }
  return DEUTSCHLAND_MATCH_RE.test(hay);
}

/**
 * Matches an article against the user's configured country/region filter.
 * Combines source metadata (`sourceRegion`) with explicit regional keywords.
 */
export function matchesUserRegionFilter(
  article: Pick<NewsArticle, 'title' | 'summary' | 'link' | 'keywords' | 'sourceId' | 'sourceName'>,
  region: UserRegion,
  sourceRegion?: string,
): boolean {
  if (region === 'INT') return true;
  if (normalizeRegionCode(sourceRegion) === region) return true;
  const pattern = REGION_KEYWORD_PATTERNS[region];
  if (!pattern) return false;
  const hay = `${article.title} ${article.summary} ${(article.keywords ?? []).join(' ')} ${article.link}`;
  return pattern.test(hay);
}

/**
 * Filters out paywalled stories while promoting a free/open-access report
 * from the same cluster to lead whenever available.
 */
export function filterFreeStories(stories: readonly HomeStory[]): HomeStory[] {
  const result: HomeStory[] = [];
  for (const story of stories) {
    if (!isLikelyPaywalledArticle(story.lead)) {
      result.push(story);
      continue;
    }
    const freeAlt = story.reports.find(report => !isLikelyPaywalledArticle(report));
    if (freeAlt) {
      const remaining = story.reports.filter(r => r.id !== freeAlt.id && !isLikelyPaywalledArticle(r));
      result.push({
        ...story,
        lead: freeAlt,
        reports: [freeAlt, ...remaining],
      });
    }
  }
  return result;
}

export function isAdvertorial(article: Pick<NewsArticle, 'title' | 'link'>): boolean {
  return ADVERTORIAL.test(article.title.trimStart()) || /\/anzeige(?:n)?\//i.test(article.link);
}

export function isBroadcasterSelfPromo(article: Pick<NewsArticle, 'title' | 'summary' | 'link'>): boolean {
  const title = article.title.trimStart();
  if (BROADCASTER_SELF_PROMO.test(title)) return true;
  if (/\/(?:in-eigener-sache|programmhinweis|newsletter|abo-angebot|nachrichten-studio-design)\//i.test(article.link)) return true;
  if (/^https?:\/\/3d\.zdf\.de\//i.test(article.link)) return true;
  return false;
}

export function isSoftOrCuriosityStory(article: Pick<NewsArticle, 'title' | 'summary' | 'category'>): boolean {
  if (PUBLIC_NEWS.has(article.category)) {
    return SOFT_CURIOSITY_TOPIC.test(article.title);
  }
  return SOFT_CURIOSITY_TOPIC.test(article.title) || SOFT_CURIOSITY_TOPIC.test((article.summary ?? '').slice(0, 160));
}

export function isFarFuturePreview(
  article: Pick<NewsArticle, 'title' | 'summary'>,
  nowMs: number = Date.now(),
): boolean {
  const currentYear = new Date(nowMs).getFullYear();
  const title = article.title;
  const years = [...title.matchAll(/\b(20[2-9]\d)\b/g)].map(m => Number(m[1]));
  if (years.some(year => year >= currentYear + 2)) {
    return true;
  }
  if (years.some(year => year === currentYear + 1) && PREVIEW_CUES.test(`${title} ${article.summary ?? ''}`)) {
    return true;
  }
  return false;
}

export function isPromotionalNoise(article: Pick<NewsArticle, 'title' | 'link'>): boolean {
  return isAdvertorial(article) || PROMO_NOISE.test(article.title.trimStart());
}

function hasSubstantiveSummary(article: NewsArticle): boolean {
  const summary = article.summary.trim();
  return summary.length >= 70 && summary !== article.title.trim();
}

export type HomeStory = ReturnType<typeof clusterStories>[number] & { reason?: string };

function rankStories(
  ranked: ScoredArticle[],
  now: number,
  fourthSlot?: (entry: ScoredArticle) => boolean,
  options: { avoidPaywalledLead?: boolean } = {},
): HomeStory[] {
  const candidates = ranked
    .filter(entry => !isAdvertorial(entry.article) && !isBroadcasterSelfPromo(entry.article))
    .map(entry => {
      let penalty = 0;
      if (TEASER.test(entry.article.title.trimStart())) penalty += 6;
      if (PROMO_NOISE.test(entry.article.title.trimStart())) penalty += 8;
      if (isSoftOrCuriosityStory(entry.article)) penalty += 4.5;
      if (isFarFuturePreview(entry.article, now)) penalty += 4.5;
      if (isLikelyPaywalledArticle(entry.article)) penalty += 3.2;
      return penalty > 0 ? { ...entry, score: entry.score - penalty } : entry;
    })
    .sort(byScore);
  const groups = clusterStories(candidates.map(entry => entry.article));
  const scores = new Map(candidates.map(entry => [entry.article.id, entry]));
  const groupsByLead = new Map<string, { lead: NewsArticle; reports: NewsArticle[] }>();

  const leads = groups.map(({ reports }) => {
    // Keep at most one report per sourceId to avoid self-duplicate "Weitere Berichte"
    const bySource = new Map<string, NewsArticle>();
    for (const report of reports) {
      const existing = bySource.get(report.sourceId);
      if (!existing) {
        bySource.set(report.sourceId, report);
      } else {
        const curScore = (scores.get(report.id)?.score ?? 0) + (report.imageUrl ? 1 : 0);
        const prevScore = (scores.get(existing.id)?.score ?? 0) + (existing.imageUrl ? 1 : 0);
        if (curScore > prevScore) bySource.set(report.sourceId, report);
      }
    }
    const deduped = [...bySource.values()];

    // Choose the best readable editorial lead in the cluster:
    // strongly prefer full-text-extractable free open-access reports, real photos, rich summaries, over paywalled/liveblogs.
    const NOARCHIVE_FREE_SOURCES = new Set(['deutschlandfunk', 'dlf-kultur']);
    const leadQuality = (art: NewsArticle) =>
      (scores.get(art.id)?.score ?? 0)
      + (art.imageUrl ? 1.5 : 0)
      + (hasSubstantiveSummary(art) ? 0.45 : 0)
      + (isFreeOpenSource(art.sourceId) && !isLikelyPaywalledArticle(art)
        ? (NOARCHIVE_FREE_SOURCES.has(art.sourceId) ? 0.65 : 1.75)
        : 0)
      - (isLikelyPaywalledArticle(art) ? 5.5 : 0)
      - (LIVEBLOG.test(art.title) ? 0.65 : 0);
    deduped.sort((a, b) => leadQuality(b) - leadQuality(a) || newestFirst(a, b));

    const bestLead = deduped[0];
    groupsByLead.set(bestLead.id, { lead: bestLead, reports: deduped });

    const entry = scores.get(bestLead.id)!;
    const ageHours = Math.max(0, (now - Date.parse(bestLead.publishedAt)) / 3_600_000);
    const bonus = Math.min(4, deduped.length - 1) * 2.4 * Math.exp(-ageHours / 18);
    return {
      ...entry,
      score: entry.score + bonus,
      reason: entry.reason ?? (bonus >= 1 ? 'Von mehreren Quellen berichtet' : undefined),
    };
  }).sort(byScore);

  const ordered = diversifyArticles(leads, true, fourthSlot)
    .map(({ article, reason }) => ({ ...groupsByLead.get(article.id)!, reason }));

  // Ensure the Aufmacher (slot 01) on Heute is readable in full text in-app whenever a strong readable story exists nearby.
  const isUnreadableLead = (art: NewsArticle) =>
    isLikelyPaywalledArticle(art) || art.sourceId === 'deutschlandfunk' || art.sourceId === 'dlf-kultur';
  if (options.avoidPaywalledLead && ordered.length > 1 && isUnreadableLead(ordered[0].lead)) {
    const readableIdx = ordered.findIndex(
      (story, idx) =>
        idx > 0
        && idx <= 5
        && !isUnreadableLead(story.lead)
        && isFreeOpenSource(story.lead.sourceId)
        && !isSoftOrCuriosityStory(story.lead),
    );
    const fallbackIdx = readableIdx > 0
      ? readableIdx
      : ordered.findIndex(
        (story, idx) => idx > 0 && idx <= 5 && !isUnreadableLead(story.lead) && !isSoftOrCuriosityStory(story.lead),
      );
    if (fallbackIdx > 0) {
      const [promoted] = ordered.splice(fallbackIdx, 1);
      ordered.unshift(promoted);
    }
  }

  return ordered;
}

function newestFirst(a: NewsArticle, b: NewsArticle): number {
  return Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || a.id.localeCompare(b.id);
}

function byScore(a: ScoredArticle, b: ScoredArticle): number {
  return b.score - a.score || newestFirst(a.article, b.article);
}

export function articleIdentity(article: NewsArticle): string {
  const link = !article.linkIsFeed && contentUrlKey(article.link, 'article');
  return link ? `url:${link}` : `id:${article.id}`;
}

export function distinctArticles(articles: NewsArticle[]): NewsArticle[] {
  const seen = new Set<string>();
  const seenIds = new Set<string>();
  return articles.filter(article => {
    const key = articleIdentity(article);
    if (seen.has(key) || seenIds.has(article.id)) return false;
    seen.add(key);
    seenIds.add(article.id);
    return true;
  });
}

export function pruneFeedArticles(articles: NewsArticle[], retention: Retention, now: number): NewsArticle[] {
  const cutoff = now - Number(retention) * DAY_MS;
  const fresh = articles.filter(article => Date.parse(article.publishedAt) > cutoff);
  return fresh.length === articles.length ? articles : fresh;
}

export function mergeFeedArticles(
  previous: NewsArticle[],
  incoming: NewsArticle[],
  retention: Retention,
  now: number,
): NewsArticle[] {
  const cacheKey = (article: NewsArticle) => JSON.stringify([article.sourceId, articleIdentity(article)]);
  const byId = new Map(previous.map(article => [cacheKey(article), article]));
  const keysById = new Map([...byId].map(([key, article]) => [article.id, key]));
  for (const article of incoming) {
    const key = cacheKey(article);
    const oldKey = keysById.get(article.id);
    if (oldKey && oldKey !== key) byId.delete(oldKey);
    const id = byId.get(key)?.id ?? article.id;
    keysById.set(id, key);
    byId.set(key, {
      ...article,
      id,
      paragraphs: article.paragraphs.slice(0, 24).map(paragraph => paragraph.slice(0, 1200)),
    });
  }
  return pruneFeedArticles([...byId.values()], retention, now).sort(newestFirst).slice(0, CACHE_LIMIT);
}

export function hydrateArticles(articles: NewsArticle[], fresh: NewsArticle[]): NewsArticle[] {
  if (!articles.length || !fresh.length) return articles;
  const byKey = new Map(fresh.map(article => [articleIdentity(article), article]));
  let changed = false;
  const next = articles.map(article => {
    const match = byKey.get(articleIdentity(article));
    if (!match) return article;
    const summary = article.summary || match.summary;
    const paragraphs = article.paragraphs.length ? article.paragraphs : match.paragraphs;
    const imageUrl = article.imageUrl ?? match.imageUrl;
    const media = article.media?.length ? article.media : match.media;
    const transcript = article.transcript ?? match.transcript;
    if (
      summary === article.summary &&
      paragraphs === article.paragraphs &&
      imageUrl === article.imageUrl &&
      media === article.media &&
      transcript === article.transcript
    ) {
      return article;
    }
    changed = true;
    return {
      ...article,
      summary,
      paragraphs,
      ...(imageUrl !== undefined && { imageUrl }),
      ...(media !== undefined && { media }),
      ...(transcript !== undefined && { transcript }),
    };
  });
  return changed ? next : articles;
}

export function buildHomeSections(
  articles: NewsArticle[],
  profile: PersonalizationProfile,
  sources: NewsSource[],
  now: number,
): Record<HomeTab, HomeStory[]> {
  const podcastIds = new Set(sources.filter(source => source.format === 'podcast').map(source => source.id));
  const publishedMsMap = new Map<string, number>();
  const getPublishedMs = (article: NewsArticle) => {
    let ts = publishedMsMap.get(article.id);
    if (ts === undefined) {
      ts = Date.parse(article.publishedAt);
      publishedMsMap.set(article.id, ts);
    }
    return ts;
  };

  const maxPublishedMs = now + CLOCK_SKEW_MS;
  const dislikedSet = new Set(profile.dislikedIds);
  const latest = distinctArticles(
    articles
      .filter(article => !podcastIds.has(article.sourceId) && !dislikedSet.has(article.id) && getPublishedMs(article) <= maxPublishedMs)
      .sort((a, b) => getPublishedMs(b) - getPublishedMs(a) || a.id.localeCompare(b.id))
  );
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayStartMs = todayStart.getTime();

  let todayPool = latest.filter(article => {
    if (dislikedSet.has(article.id) || isAdvertorial(article) || isBroadcasterSelfPromo(article)) return false;
    const published = getPublishedMs(article);
    return published >= todayStartMs && published <= maxPublishedMs;
  });

  // Early-morning grace backfill (00:00–06:00 local) so Heute is never barren right after midnight
  if (todayPool.length < 8 && now - todayStartMs < 6 * 3_600_000) {
    const overnightCutoff = now - 18 * 3_600_000;
    todayPool = latest.filter(article => {
      if (dislikedSet.has(article.id) || isAdvertorial(article) || isBroadcasterSelfPromo(article)) return false;
      const published = getPublishedMs(article);
      return published >= overnightCutoff && published <= maxPublishedMs;
    });
  }

  const headlines = todayPool.map((article): ScoredArticle => {
    const ageHours = Math.max(0, (now - getPublishedMs(article)) / (60 * 60 * 1000));
    const publicNewsBonus = PUBLIC_NEWS.has(article.category) ? 2.6 * Math.exp(-ageHours / 14) : 0;
    const editorialBonus = (article.imageUrl ? 0.85 : 0) * Math.exp(-ageHours / 24)
      + (hasSubstantiveSummary(article) ? 0.4 : 0);
    const negTopic = Math.min(0, Math.max(-2.5, (profile.topicWeights[article.category] ?? 0) * 0.6));
    const negSource = Math.min(0, Math.max(-1.5, (profile.sourceWeights[article.sourceId] ?? 0) * 0.4));
    const negKwSum = article.keywords.reduce((sum, kw) => sum + Math.min(0, profile.keywordWeights[kw] ?? 0), 0);
    const negKw = Math.max(-2, negKwSum * 0.35);
    const score = 8 * Math.exp(-ageHours / 18) + publicNewsBonus + editorialBonus
      + (article.isBreaking ? 8 * Math.exp(-ageHours / 12) : 0)
      + negTopic + negSource + negKw;
    return { article, score, reason: article.isBreaking ? 'Eilmeldung' : undefined };
  });

  const recentCutoff = now - 2 * DAY_MS;
  const recent = latest.filter(article => {
    if (isAdvertorial(article) || isBroadcasterSelfPromo(article)) return false;
    const published = getPublishedMs(article);
    return published > recentCutoff && published <= maxPublishedMs;
  });

  const personal = rankArticlesForYou(recent, profile, sources, now, false, 24);
  const hasInterests = [profile.topicWeights, profile.sourceWeights, profile.keywordWeights]
    .some(weights => Object.values(weights).some(weight => weight > 0));
  const publicOutsideInterests = ({ article }: ScoredArticle) =>
    (PUBLIC_NEWS.has(article.category) || article.isBreaking === true)
    && getPublishedMs(article) >= now - DAY_MS
    && (profile.topicWeights[article.category] ?? 0) <= 0
    && (profile.sourceWeights[article.sourceId] ?? 0) <= 0
    && !article.keywords.some(keyword => (profile.keywordWeights[keyword] ?? 0) > 0);

  return {
    Heute: rankStories(headlines, now, undefined, { avoidPaywalledLead: true }),
    'Für dich': rankStories(personal, now, hasInterests ? publicOutsideInterests : undefined),
    Neueste: clusterStories(latest),
  };
}

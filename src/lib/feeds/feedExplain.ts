import type { AppLanguage, NewsCategory, PersonalizationProfile } from '../../types/news';
import type { HomeStory } from './newsFeed';
import { localizeRankingReason } from '../search/personalization';
import type { HomeTab } from '../storage/preferences';

export interface FeedExplainContext {
  tab: HomeTab | 'smart';
  smartFeedName?: string;
  profile: PersonalizationProfile;
  selectedTopics?: readonly NewsCategory[];
  nowMs?: number;
  lang: AppLanguage;
  categoryLabel: (category: string) => string;
}

const PUBLIC_NEWS = new Set<NewsCategory>(['Politik', 'Europa', 'Wirtschaft', 'Wissenschaft']);

interface ExplainTemplates {
  breakingFresh: string;
  multiSource: (count: number) => string;
  smartFeed: (name: string) => string;
  selectedTopic: (topic: string) => string;
  frequentSource: (source: string) => string;
  publicNewsLead: (topic: string) => string;
  latestChrono: string;
  freshToday: string;
  forYouFresh: (source: string) => string;
}

const TEMPLATES: Record<AppLanguage, ExplainTemplates> = {
  de: {
    breakingFresh: 'Eilmeldung · gerade aktuell',
    multiSource: count => `Top-Thema · ${count} Quellen berichten`,
    smartFeed: name => `Aus deinem Smart-Feed „${name}“`,
    selectedTopic: topic => `Passt zu deinem Thema ${topic}`,
    frequentSource: source => `Häufig gelesene Quelle: ${source}`,
    publicNewsLead: topic => `Wichtige Meldung aus ${topic}`,
    latestChrono: 'Aktuell in Neueste · chronologisch sortiert',
    freshToday: 'Aktuell heute in deinen Quellen',
    forYouFresh: source => `Neu von deiner Quelle ${source}`,
  },
  en: {
    breakingFresh: 'Breaking news · just in',
    multiSource: count => `Top story · ${count} sources reporting`,
    smartFeed: name => `From your Smart Feed “${name}”`,
    selectedTopic: topic => `Matches your topic ${topic}`,
    frequentSource: source => `Frequently read source: ${source}`,
    publicNewsLead: topic => `Major story in ${topic}`,
    latestChrono: 'Latest feed · chronological order',
    freshToday: 'Fresh today from your sources',
    forYouFresh: source => `New from your source ${source}`,
  },
  fr: {
    breakingFresh: 'Dernière minute · à l’instant',
    multiSource: count => `Sujet majeur · ${count} sources en parlent`,
    smartFeed: name => `De votre flux intelligent « ${name} »`,
    selectedTopic: topic => `Correspond à votre thème ${topic}`,
    frequentSource: source => `Source souvent lue : ${source}`,
    publicNewsLead: topic => `Actualité majeure en ${topic}`,
    latestChrono: 'Dernières actualités · ordre chronologique',
    freshToday: 'Récent aujourd’hui dans vos sources',
    forYouFresh: source => `Nouveau depuis ${source}`,
  },
  es: {
    breakingFresh: 'Última hora · ahora mismo',
    multiSource: count => `Tema destacado · ${count} fuentes informan`,
    smartFeed: name => `De tu Smart-Feed «${name}»`,
    selectedTopic: topic => `Coincide con tu tema ${topic}`,
    frequentSource: source => `Fuente que lees a menudo: ${source}`,
    publicNewsLead: topic => `Noticia destacada en ${topic}`,
    latestChrono: 'Lo último · orden cronológico',
    freshToday: 'Reciente hoy en tus fuentes',
    forYouFresh: source => `Nuevo de tu fuente ${source}`,
  },
  it: {
    breakingFresh: 'Ultime notizie · appena arrivato',
    multiSource: count => `Tema principale · ${count} fonti ne parlano`,
    smartFeed: name => `Dal tuo Smart-Feed “${name}”`,
    selectedTopic: topic => `In linea con il tuo tema ${topic}`,
    frequentSource: source => `Fonte letta spesso: ${source}`,
    publicNewsLead: topic => `Notizia rilevante in ${topic}`,
    latestChrono: 'Ultime notizie · ordine cronologico',
    freshToday: 'Aggiornamento di oggi dalle tue fonti',
    forYouFresh: source => `Nuovo dalla fonte ${source}`,
  },
  pt: {
    breakingFresh: 'Última hora · agora mesmo',
    multiSource: count => `Tema em destaque · ${count} fontes noticiam`,
    smartFeed: name => `Do seu Smart-Feed “${name}”`,
    selectedTopic: topic => `Combina com seu tema ${topic}`,
    frequentSource: source => `Fonte lida com frequência: ${source}`,
    publicNewsLead: topic => `Notícia importante em ${topic}`,
    latestChrono: 'Mais recentes · ordem cronológica',
    freshToday: 'Recente hoje nas suas fontes',
    forYouFresh: source => `Novo da fonte ${source}`,
  },
};

/**
 * Returns a concise, honest, localized 1-line explanation of why a story is shown
 * in its current position in the feed. Every feed item receives a clear explanation.
 */
export function explainFeedStory(story: HomeStory, ctx: FeedExplainContext): string {
  const tpl = TEMPLATES[ctx.lang] ?? TEMPLATES.de;
  const article = story.lead;
  const distinctSourceCount = new Set(story.reports.map(r => r.sourceId)).size;

  if (ctx.tab === 'smart' && ctx.smartFeedName) {
    return tpl.smartFeed(ctx.smartFeedName);
  }

  if (article.isBreaking) {
    return tpl.breakingFresh;
  }

  if (story.reason === 'Wichtiges Thema außerhalb deiner Interessen') {
    return localizeRankingReason(story.reason, ctx.lang, ctx.categoryLabel) ?? tpl.freshToday;
  }

  if (distinctSourceCount >= 2) {
    return tpl.multiSource(distinctSourceCount);
  }

  if (ctx.tab === 'Neueste') {
    return tpl.latestChrono;
  }

  const localizedTopic = ctx.categoryLabel(article.category);
  const selectedTopics = ctx.selectedTopics ?? [];
  const topicWeight = ctx.profile.topicWeights[article.category] ?? 0;
  const sourceWeight = ctx.profile.sourceWeights[article.sourceId] ?? 0;
  const sourceReadingSecs = ctx.profile.readingSecondsBySource?.[article.sourceId] ?? 0;

  if (ctx.tab === 'Für dich') {
    if (selectedTopics.includes(article.category) || topicWeight >= 1.2) {
      return tpl.selectedTopic(localizedTopic);
    }
    if (sourceWeight >= 1.0 || sourceReadingSecs >= 60) {
      return tpl.frequentSource(article.sourceName);
    }
    if (story.reason) {
      return localizeRankingReason(story.reason, ctx.lang, ctx.categoryLabel) ?? tpl.forYouFresh(article.sourceName);
    }
    return tpl.forYouFresh(article.sourceName);
  }

  // Heute tab
  if (selectedTopics.includes(article.category) && topicWeight >= 0.8) {
    return tpl.selectedTopic(localizedTopic);
  }
  if (PUBLIC_NEWS.has(article.category)) {
    return tpl.publicNewsLead(localizedTopic);
  }
  if (sourceWeight >= 1.5 || sourceReadingSecs >= 90) {
    return tpl.frequentSource(article.sourceName);
  }
  if (story.reason) {
    return localizeRankingReason(story.reason, ctx.lang, ctx.categoryLabel) ?? tpl.freshToday;
  }
  return tpl.freshToday;
}

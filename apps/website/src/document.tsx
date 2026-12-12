import { renderToStaticMarkup } from 'react-dom/server';
import { Page } from './Page.tsx';
import { alternateRoutes, canonicalFor, routes, type Route } from './content/meta.ts';
import { faqEntriesDe, faqEntriesEn } from './content/faq.ts';
import { isPreview, site } from './content/site.ts';

/* Structured data (#281): MobileApplication + FAQPage as real HTML JSON-LD.
   No aggregateRating – that only appears once genuine Play ratings exist. */
function faqPageData(canonical: string, entries: typeof faqEntriesDe) {
  return {
    '@type': 'FAQPage',
    '@id': `${canonical}#faq`,
    inLanguage: canonical.endsWith('/en/') ? 'en' : 'de-DE',
    mainEntity: entries.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}

function mobileApplicationData(canonical: string, english: boolean) {
  return {
    '@type': 'MobileApplication',
    '@id': `${canonical}#app`,
    name: 'OpenNews',
    alternateName: english ? 'OpenNews Web App & Android App' : 'OpenNews Web-App & Android-App',
    applicationCategory: 'NewsApplication',
    operatingSystem: 'Web, Android, iOS (PWA), Windows, macOS, Linux',
    url: `${canonical.replace(/\/(en\/)?$/, '/')}app/`,
    downloadUrl: 'https://play.google.com/apps/testing/io.opennews.app',
    codeRepository: site.sourceUrl,
    softwareVersion: 'Closed Alpha / Live Web-App',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
    featureList: english ? [
      'Bundle related articles from multiple sources',
      '164 feeds in 6 languages, OPML import/export',
      '72+ live radio stations including Android Auto',
      'Video clips and daily audio briefing',
      'Optional reader mode that respects publishers',
      'Android home-screen widget',
      '100% open source, no account, no tracking',
    ] : [
      'Multi-Quellen-Clustering für objektiven Überblick',
      'Unterstützung für sechs Sprachen parallel',
      '72+ kuratierte Live-Radiosender inklusive Android Auto',
      'Kurze Video-Clips und Audio-Tagesüberblick',
      'Opt-in Readability-Volltext-Lesemodus mit Verlagsschutz',
      'Android Homescreen-Widget',
      '100 Prozent Open Source ohne Benutzerkonto und ohne Tracking',
    ],
    description: english
      ? 'OpenNews bundles self-chosen news sources in six languages, brings together articles, video clips and live radio, and protects privacy with no tracking or login.'
      : 'OpenNews bündelt selbst gewählte Nachrichtenquellen in sechs Sprachen, vereint Artikel, Video-Clips und Live-Radio und schützt die Privatsphäre ohne Tracking oder Login.',
  };
}

export function renderDocument(template: string, path: Route) {
  const { title, description } = routes[path];
  const canonical = canonicalFor(path);
  const socialImage = site.url ? `${site.url}/og/opennews.jpg` : undefined;
  const isLanding = path === '/';
  const isEnglish = path === '/en/' || path === '/en/features/';
  const graph: Array<Record<string, unknown>> = [];
  if (canonical && !isPreview && isLanding) {
    graph.push(
      {
        '@type': 'WebSite',
        '@id': `${canonical}#website`,
        url: canonical,
        name: site.name,
        inLanguage: 'de-DE',
        description: 'Offizielle Homepage der Open-Source Nachrichten-App OpenNews für Web und Android.',
      },
      mobileApplicationData(canonical, false),
      faqPageData(canonical, faqEntriesDe),
    );
  }
  if (canonical && !isPreview && path === '/en/') {
    graph.push(mobileApplicationData(canonical, true), faqPageData(canonical, faqEntriesEn));
  }
  if (canonical && !isPreview && path === '/faq/') {
    graph.push(faqPageData(canonical, faqEntriesDe));
  }
  const data = graph.length > 0 ? { '@context': 'https://schema.org', '@graph': graph } : undefined;
  const alternate = alternateRoutes[path];
  const alternateCanonical = alternate ? canonicalFor(alternate) : undefined;
  const head = renderToStaticMarkup(<>
    <title>{title}</title>
    <meta name="description" content={description} />
    {isLanding && <>
      <meta name="keywords" content="OpenNews, Open Source Nachrichten App, News Aggregator ohne Tracking, RSS Reader Deutsch, Android News App, Web-App Nachrichten, Multi-Quellen Nachrichten, Live Radio News, Readability Lesemodus" />
      <meta name="author" content="OpenNews (mixxermannipro)" />
    </>}
    <meta name="theme-color" content="#141517" media="(prefers-color-scheme: dark)" />
    <meta name="theme-color" content="#F7F7F5" media="(prefers-color-scheme: light)" />
    {(isPreview || path === '/404') && <meta name="robots" content="noindex, nofollow" />}
    <meta property="og:type" content="website" />
    <meta property="og:locale" content={isEnglish ? 'en_US' : 'de_DE'} />
    <meta property="og:site_name" content={site.name} />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
    {canonical && <><link rel="canonical" href={canonical} /><meta property="og:url" content={canonical} /></>}
    {canonical && alternateCanonical && <>
      <link rel="alternate" hrefLang={isEnglish ? 'de' : 'en'} href={alternateCanonical} />
      <link rel="alternate" hrefLang={isEnglish ? 'en' : 'de'} href={canonical} />
      <link rel="alternate" hrefLang="x-default" href={isEnglish ? canonical.replace('/en/', '/') : canonical} />
    </>}
    {socialImage && <>
      <meta property="og:image" content={socialImage} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content="OpenNews mit der App-Ansicht Heute" />
      <meta name="twitter:card" content="summary_large_image" />
    </>}
    {data && <script type="application/ld+json" dangerouslySetInnerHTML={{
      __html: JSON.stringify(data).replace(/</g, '\\u003c'),
    }} />}
  </>);
  const bodyClass = isLanding ? 'page-landing' : 'page-legal';
  const localizedTemplate = isEnglish ? template.replace('<html lang="de"', '<html lang="en"') : template;
  // React SSR keeps the hrefLang prop name; HTML wants plain hreflang.
  const staticHead = head.replaceAll('hrefLang=', 'hreflang=');
  return localizedTemplate.replace('<!--site-head-->', () => staticHead)
    .replace('<body>', () => `<body class="${bodyClass}">`)
    .replace('<!--site-body-->', () => renderToStaticMarkup(<Page path={path} />));
}
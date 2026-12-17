import { renderToStaticMarkup } from 'react-dom/server';
import { Page } from './Page.tsx';
import { alternateRoutes, canonicalFor, routes, type Route } from './content/meta.ts';
import { faqEntriesDe, faqEntriesEn, landingFaqEntriesDe } from './content/faq.ts';
import { productData } from './content/productData.ts';
import { isPreview, site } from './content/site.ts';

/* Structured data: WebSite + MobileApplication + FAQPage as static HTML JSON-LD.
   All numbers derive from productData (single source of truth).
   No aggregateRating – that only appears once genuine Play ratings exist. */
function faqPageData(canonical: string, entries: typeof faqEntriesDe, english: boolean) {
  return {
    '@type': 'FAQPage',
    '@id': `${canonical}#faq`,
    inLanguage: english ? 'en' : 'de-DE',
    mainEntity: entries.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}

function mobileApplicationData(canonical: string, english: boolean) {
  const {
    version,
    latestReleaseDate,
    sourcesCount,
    languageCount,
    starterPacksCount,
    radioCount,
    offlinePackMax,
    license,
  } = productData;

  const featureList = english
    ? [
        `${sourcesCount} curated feeds & ${starterPacksCount} starter packs across ${languageCount} languages, plus OPML import/export`,
        'Zero-API multi-source perspective bundling and local ranking on device',
        `${radioCount} curated live HTTPS radio stations including Android Auto`,
        'Short vertical video clips and inline 2-minute daily briefing',
        'Publisher-safe reader mode that respects paywalls and links to original sources',
        offlinePackMax
          ? `Offline reading pack (up to ${offlinePackMax} articles) and Android home-screen widget`
          : 'Offline reading pack and Android home-screen widget',
        `Free and open source (${license}) without an account or user tracking`,
      ]
    : [
        `${sourcesCount} kuratierte Feeds & ${starterPacksCount} Starterpakete in ${languageCount} Sprachen, inklusive OPML-Import/-Export`,
        'Zero-API-Perspektivenvergleich und lokale Sortierung direkt auf dem Gerät',
        `${radioCount} kuratierte Live-HTTPS-Radiosender inklusive Android Auto`,
        'Kurze Video-Clips und integriertes 2-Minuten-Tagesbriefing',
        'Lesemodus mit Verlagsschutz und konsequentem Paywall-Respekt',
        offlinePackMax
          ? `Offline-Paket (bis zu ${offlinePackMax} Artikel) und Android-Homescreen-Widget`
          : 'Offline-Paket und Android-Homescreen-Widget',
        `Kostenlos und Open Source (${license}) ohne Benutzerkonto und ohne Tracking`,
      ];

  return {
    '@type': 'MobileApplication',
    '@id': `${canonical}#app`,
    name: 'OpenNews',
    alternateName: english ? 'OpenNews Web App & Android App' : 'OpenNews Web-App & Android-App',
    applicationCategory: 'NewsApplication',
    operatingSystem: 'Web (PWA: iOS, iPadOS, macOS, Windows, Linux), Android',
    url: `${canonical.replace(/\/(en\/)?$/, '/')}app/`,
    downloadUrl: site.playStoreUrl ?? 'https://play.google.com/apps/testing/io.opennews.app',
    codeRepository: site.sourceUrl,
    license: 'https://www.gnu.org/licenses/agpl-3.0.html',
    softwareVersion: version,
    dateModified: latestReleaseDate,
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
    featureList,
    description: english
      ? `OpenNews bundles ${sourcesCount} self-chosen feeds across ${languageCount} languages, brings together articles, video clips and ${radioCount} live radio stations, and works with no account or tracking.`
      : `OpenNews bündelt ${sourcesCount} selbst gewählte Nachrichtenquellen in ${languageCount} Sprachen, vereint Artikel, Video-Clips und ${radioCount} Live-Radiosender und arbeitet ohne Tracking oder Konto.`,
  };
}

export function renderDocument(template: string, path: Route) {
  const { title, description } = routes[path];
  const canonical = canonicalFor(path);
  const socialImage = site.url ? `${site.url}/og/opennews.jpg` : undefined;
  const isLanding = path === '/' || path === '/en/';
  const isEnglish = path === '/en/' || path === '/en/features/';
  const graph: Array<Record<string, unknown>> = [];

  if (canonical && !isPreview && path === '/') {
    graph.push(
      {
        '@type': 'WebSite',
        '@id': `${canonical}#website`,
        url: canonical,
        name: site.name,
        inLanguage: 'de-DE',
        description: 'Offizielle Produktwebsite der Open-Source-Nachrichten-App OpenNews für Web und Android.',
      },
      mobileApplicationData(canonical, false),
      faqPageData(canonical, landingFaqEntriesDe, false),
    );
  }
  if (canonical && !isPreview && path === '/en/') {
    graph.push(
      {
        '@type': 'WebSite',
        '@id': `${canonical}#website`,
        url: canonical,
        name: site.name,
        inLanguage: 'en',
        description: 'Official product website of the open-source news app OpenNews for Web and Android.',
      },
      mobileApplicationData(canonical, true),
      faqPageData(canonical, faqEntriesEn, true),
    );
  }
  if (canonical && !isPreview && path === '/faq/') {
    graph.push(faqPageData(canonical, faqEntriesDe, false));
  }

  const data = graph.length > 0 ? { '@context': 'https://schema.org', '@graph': graph } : undefined;
  const alternate = alternateRoutes[path];
  const alternateCanonical = alternate ? canonicalFor(alternate) : undefined;
  const head = renderToStaticMarkup(<>
    <title>{title}</title>
    <meta name="description" content={description} />
    {isLanding && <meta name="author" content="OpenNews (mixxermannipro)" />}
    <meta name="theme-color" content="#0f1013" media="(prefers-color-scheme: dark)" />
    <meta name="theme-color" content="#f5f3ee" media="(prefers-color-scheme: light)" />
    <link rel="alternate" type="application/atom+xml" title="OpenNews Changelog" href="/changelog.xml" />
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
      <link rel="alternate" hrefLang="x-default" href={isEnglish ? alternateCanonical : canonical} />
    </>}
    {socialImage && <>
      <meta property="og:image" content={socialImage} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta
        property="og:image:alt"
        content={
          isEnglish
            ? 'OpenNews app preview with Today view and sample headlines'
            : 'OpenNews mit der App-Ansicht Heute und Beispieldaten'
        }
      />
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
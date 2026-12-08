import { renderToStaticMarkup } from 'react-dom/server';
import { Page } from './Page.tsx';
import { canonicalFor, routes, type Route } from './content/meta.ts';
import { isPreview, site } from './content/site.ts';

/* Die fünf sichtbaren FAQ-Paare der Landing Page als Klartext für JSON-LD.
   Anzeige-Quelle bleibt das JSX in LandingPage.tsx; diese Kopie dient nur
   den Strukturierten Daten und muss bei FAQ-Änderungen mitgezogen werden. */
const landingFaq = [
  {
    question: 'Was unterscheidet OpenNews von anderen Nachrichten-Apps?',
    answer: 'OpenNews arbeitet ohne intransparente Empfehlungs-Algorithmen und ohne Nutzertracking. Du bestimmst deine Quellen in bis zu sechs Sprachen selbst, bekommst verwandte Artikel übersichtlich gebündelt und hast Live-Radio sowie Video-Clips direkt integriert.',
  },
  {
    question: 'Kostet OpenNews etwas oder brauche ich ein Konto?',
    answer: 'Nein. OpenNews ist kostenlos, Open Source und funktioniert sofort ohne Anmeldung. Deine Quellen, Lesezeichen und Einstellungen bleiben lokal auf deinem Gerät.',
  },
  {
    question: 'Wie kann ich die Android-App im geschlossenen Alpha-Test ausprobieren?',
    answer: 'Tritt einfach mit deinem Google-Play-Konto der offiziellen Google-Testergruppe bei und öffne danach den Play-Store-Testlink im Bereich „Installieren“. Anschließend kannst du die App regulär über Google Play laden und erhältst automatische Updates.',
  },
  {
    question: 'Funktioniert OpenNews auch auf dem iPhone, iPad oder Desktop?',
    answer: 'Ja. Über opennews-app.pages.dev/app/ läuft OpenNews als schnelle Progressive Web App auf iOS, iPadOS, macOS, Windows und Linux – inklusive Vollbild-Installation auf dem Homescreen.',
  },
  {
    question: 'Werden Paywalls und Verlagsrechte respektiert?',
    answer: 'Ausdrücklich ja. OpenNews umgeht keine Bezahlschranken. Der opt-in Readability-Lesemodus bereitet ausschließlich frei zugängliche Artikel sauber auf und verlinkt immer direkt zum ursprünglichen Verlag.',
  },
];

export function renderDocument(template: string, path: Route) {
  const { title, description } = routes[path];
  const canonical = canonicalFor(path);
  const socialImage = site.url ? `${site.url}/og/opennews.jpg` : undefined;
  const isLanding = path === '/';
  const data = canonical && isLanding && !isPreview ? {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${canonical}#website`,
        url: canonical,
        name: site.name,
        inLanguage: 'de-DE',
        description: 'Offizielle Homepage der Open-Source Nachrichten-App OpenNews für Web und Android.',
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${canonical}#app`,
        name: 'OpenNews',
        alternateName: 'OpenNews Web-App & Android-App',
        applicationCategory: 'NewsApplication',
        operatingSystem: 'Web, Android, iOS (PWA), Windows, macOS, Linux',
        url: `${canonical}app/`,
        downloadUrl: 'https://play.google.com/apps/testing/io.opennews.app',
        codeRepository: site.sourceUrl,
        softwareVersion: 'Closed Alpha / Live Web-App',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
        featureList: [
          'Multi-Quellen-Clustering für objektiven Überblick',
          'Unterstützung für sechs Sprachen parallel',
          '70+ kuratierte Live-Radiosender inklusive Android Auto Sync',
          'Kurze Video-Clips und Audio-Tagesüberblick',
          'Opt-in Readability-Volltext-Lesemodus mit Verlagsschutz',
          'Android Homescreen-Widget',
          '100 Prozent Open Source ohne Benutzerkonto und ohne Tracking',
        ],
        description: 'OpenNews bündelt selbst gewählte Nachrichtenquellen in sechs Sprachen, vereint Artikel, Video-Clips und Live-Radio und schützt die Privatsphäre ohne Tracking oder Login.',
      },
      {
        '@type': 'FAQPage',
        '@id': `${canonical}#faq`,
        mainEntity: landingFaq.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: { '@type': 'Answer', text: item.answer },
        })),
      },
    ],
  } : undefined;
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
    <meta property="og:locale" content="de_DE" />
    <meta property="og:site_name" content={site.name} />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
    {canonical && <><link rel="canonical" href={canonical} /><meta property="og:url" content={canonical} /></>}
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
  return template.replace('<!--site-head-->', () => head)
    .replace('<body>', () => `<body class="${bodyClass}">`)
    .replace('<!--site-body-->', () => renderToStaticMarkup(<Page path={path} />));
}
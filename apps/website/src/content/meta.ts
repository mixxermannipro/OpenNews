import { productData } from './productData.ts';
import { site } from './site.ts';

const { sourcesCount, languageCount, radioCount } = productData;

/* Every indexable route carries its own title (50–60 chars) and description
   (150–160 chars) – enforced by meta.test.ts. Adding a route here is enough:
   the prerender build, the canonical links and the sitemap follow. */
export const routes = {
  '/': {
    title: 'OpenNews – Private Nachrichten-App ohne Tracking & Werbung',
    description: `OpenNews bündelt ${sourcesCount} Feeds in ${languageCount} Sprachen, ${radioCount} Radiosender, Clips und einen ruhigen Reader für Web & Android – kostenlos, Open Source, ohne Konto & Werbung.`,
  },
  '/features/': {
    title: 'OpenNews Funktionen – Quellen, Bündelung, Radio & Widget',
    description: `${sourcesCount} Feeds in ${languageCount} Sprachen, Perspektivenvergleich, ${radioCount} Live-Radiosender, Clips, OPML-Import/Export, Offline-Paket, Android Auto und Android-Widget im Überblick.`,
  },
  '/privatsphaere/': {
    title: 'Privatsphäre bei OpenNews – kein Tracking, offener Code',
    description: 'OpenNews läuft ohne Konto, Werbung und Tracking. Quellen, Verlauf und Einstellungen bleiben lokal; wie Feeds im Web und auf Android laden, zeigen wir offen.',
  },
  '/faq/': {
    title: 'OpenNews FAQ – Antworten zu Kosten, Konto & iPhone',
    description: 'Was kostet OpenNews? Brauchst du ein Konto? Wie läuft es auf iOS und im Play-Store-Test? Antworten zu Datenschutz, Quellen und Funktionen im Überblick.',
  },
  '/changelog/': {
    title: 'OpenNews Changelog – alle Neuerungen & Versionen im Blick',
    description: 'Alle wesentlichen Änderungen an OpenNews direkt aus den Release-Notizen: neue Funktionen, Korrekturen und Verbesserungen jeder Version – auch als Atom-Feed.',
  },
  '/en/': {
    title: 'OpenNews – Private News App Without Tracking & Ads',
    description: `OpenNews bundles ${sourcesCount} curated feeds in ${languageCount} languages, ${radioCount} live radio stations, video clips and a calm reader for Web & Android – free, open source, no tracking.`,
  },
  '/en/features/': {
    title: 'OpenNews Features – Sources, Bundling, Radio & Widget',
    description: `Explore ${sourcesCount} curated feeds in ${languageCount} languages, perspective bundling, ${radioCount} live radio stations, video clips, OPML import, offline reading pack, Android Auto & widget.`,
  },
  '/datenschutz/': {
    title: 'Datenschutz bei OpenNews – lokal lesen, ohne Tracking',
    description: 'Wie OpenNews mit deinen Daten umgeht: alles lokal auf deinem Gerät, 0 Tracker, kein Konto. Feed-Abrufe, Hosting und deine Rechte auf einen Blick erklärt.',
  },
  '/impressum/': {
    title: 'Impressum von OpenNews – Betreiber & Kontaktangaben',
    description: 'Anbieterkennzeichnung der OpenNews-Website und -App: Betreiber der Website, ladungsfähige Anschrift und Kontaktmöglichkeiten auf einen Blick hier erklärt.',
  },
  '/kontakt/': {
    title: 'Kontakt zu OpenNews – Feedback, Fehler & Datenschutz',
    description: 'Du hast Feedback, einen Fehler gefunden oder eine Datenschutzfrage? Schreib uns gern – mit App-Version und kurzer Beschreibung geht es am schnellsten.',
  },
  '/404': {
    title: 'Seite nicht gefunden – OpenNews',
    description: 'Zurück zur OpenNews-Startseite.',
  },
} as const;

export type Route = keyof typeof routes;

export function canonicalFor(path: Route): string | undefined {
  if (site.url && path !== '/404') return site.url + path;
}

/** DE <-> EN counterpart for hreflang alternates (undefined when none exists). */
export const alternateRoutes: Partial<Record<Route, Route>> = {
  '/': '/en/',
  '/en/': '/',
  '/features/': '/en/features/',
  '/en/features/': '/features/',
};

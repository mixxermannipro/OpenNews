import { site } from './site.ts';

/* Every indexable route carries its own title (50–60 chars) and description
   (150–160 chars) – enforced by meta.test.ts. Adding a route here is enough:
   the prerender build, the canonical links and the sitemap follow. */
export const routes = {
  '/': {
    title: 'OpenNews – Private Nachrichten-App ohne Tracking & Werbung',
    description: 'OpenNews bündelt Nachrichten aus 164 Feeds in 6 Sprachen – ganz ohne Konto, Tracking oder Werbung. Perspektiven vergleichen, Radio hören, lokal lesen.',
  },
  '/features/': {
    title: 'OpenNews Funktionen – Quellen, Bündelung, Radio & Widget',
    description: '164 Feeds in 6 Sprachen, Perspektiven bündeln, 72+ Radiosender, Video-Clips, Homescreen-Widget, Offline-Paket und Android Auto – OpenNews im Überblick.',
  },
  '/privatsphaere/': {
    title: 'Privatsphäre bei OpenNews – 0 Tracker, alles lokal',
    description: 'OpenNews läuft ohne Tracking, Konto und Werbung. Quellen, Leseverlauf und Einstellungen bleiben lokal auf deinem Gerät – versprochen und für alle nachprüfbar.',
  },
  '/faq/': {
    title: 'OpenNews FAQ – Antworten zu Kosten, Konto & iPhone',
    description: 'Was kostet OpenNews? Brauchst du ein Konto? Läuft es auf dem iPhone? Hier findest du die wichtigsten Antworten zu Installation, Datenschutz und Quellen.',
  },
  '/changelog/': {
    title: 'OpenNews Changelog – alle Neuerungen & Versionen im Blick',
    description: 'Alle wesentlichen Änderungen an OpenNews auf einen Blick: neue Funktionen, Verbesserungen und Korrekturen jeder Version – mit Atom-Feed zum Abonnieren.',
  },
  '/en/': {
    title: 'OpenNews – Private News App Without Tracking & Ads',
    description: 'OpenNews bundles news from 164 feeds in 6 languages – without an account, tracking or advertising. Compare perspectives, hear live radio, read locally.',
  },
  '/en/features/': {
    title: 'OpenNews Features – Sources, Bundling, Radio & Widget',
    description: '164 feeds in 6 languages, bundle perspectives side by side, 72+ radio stations, video clips, widget, offline pack and Android Auto – OpenNews at a glance.',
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

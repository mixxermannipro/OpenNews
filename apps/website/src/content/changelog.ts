export interface ChangelogEntry {
  version: string;
  date: string; // ISO date (YYYY-MM-DD)
  title: string;
  summary: string;
}

/* Own release notes for /changelog/ and the Atom feed (/changelog.xml).
   Summaries are written for this page; the full technical changelog remains
   in the repository (CHANGELOG.md at the repo root). */
export const changelogEntries: ChangelogEntry[] = [
  {
    version: '0.3.2',
    date: '2026-12-11',
    title: 'Stabiler Play-Store-Build & GitHub-Release',
    summary: 'Capacitor wurde auf die für den Release-Workflow passende Version 8.6.3 zurückgesetzt. Der Play-Store-Workflow veröffentlicht jetzt zusätzlich ein GitHub-Release mit dem signierten App-Paket.',
  },
  {
    version: '0.3.1',
    date: '2026-12-11',
    title: 'Neue Produktwebsite',
    summary: 'Die OpenNews-Website erscheint in redaktionellem Design: Startseite mit App-Einblick in Heute, Entdecken und Medien, FAQ sowie eigener Datenschutz- und Kontaktseite – alle Inhalte auch ohne JavaScript lesbar.',
  },
  {
    version: '0.3.0',
    date: '2026-12-08',
    title: 'Feinschliff, Tempo und neue Suche',
    summary: 'Aufgeräumtes Repository mit sortierter Dokumentation, einheitliche Bewegungs- und Glas-Details, messbar schnellerer Start, durchsuchbare Einstellungen, vereinheitlichte Quellensuche in vielen Sprachen, moderner Radio-Katalog mit 72 Sendern und die mobile Navigationspille mit Wisch-Geste. OpenNews steht jetzt unter der AGPL-3.0-or-later.',
  },
  {
    version: '0.2.1',
    date: '2026-12-07',
    title: 'Eine Version für alles',
    summary: 'App-Version wird zentral gepflegt und in Web-App, Website und Store-Builds ausgespielt. Die Web-App informiert dich mit einem Hinweis, sobald eine neue Version bereitsteht.',
  },
  {
    version: '0.2.0',
    date: '2026-11-26',
    title: 'Robuster, sicherer, respektvoller',
    summary: 'Schlankere Architektur, neue Speicher-Resilienz mit Migrationen, lokale Schlüssel für eigene KI-Dienste, gehärtete Android-App – und ein klarer Grundsatz: Paywalls und Verlagsrechte werden respektiert, niemals umgangen.',
  },
  {
    version: '0.1.0-alpha.1',
    date: '2026-11-21',
    title: 'Erste öffentliche Vorabversion',
    summary: 'Der Anfang: OpenNews für Web/PWA und Android mit kuratierten RSS-, Atom- und Podcast-Feeds, lokalem Ranking, Reader mit Vorlesen, Tagesüberblick, Homescreen-Widget und Android Auto.',
  },
];

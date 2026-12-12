export interface FaqEntry {
  question: string;
  answer: string;
}

/* Single source for the visible /faq/ page and the FAQPage structured data.
   The landing page keeps its own visible accordion (LandingPage.tsx); its
   JSON-LD copy lives here too so the two never drift apart silently. */
export const faqEntriesDe: FaqEntry[] = [
  {
    question: 'Was unterscheidet OpenNews von anderen Nachrichten-Apps?',
    answer: 'OpenNews arbeitet ohne intransparente Empfehlungs-Algorithmen und ohne Nutzertracking. Du bestimmst deine Quellen in bis zu sechs Sprachen selbst, bekommst verwandte Artikel übersichtlich gebündelt und hast Live-Radio sowie Video-Clips direkt integriert.',
  },
  {
    question: 'Kostet OpenNews etwas oder brauche ich ein Konto?',
    answer: 'Nein. OpenNews ist kostenlos, Open Source und funktioniert sofort ohne Anmeldung. Deine Quellen, Lesezeichen und Einstellungen bleiben lokal auf deinem Gerät.',
  },
  {
    question: 'In welchen Sprachen und mit wie vielen Quellen arbeitet OpenNews?',
    answer: 'OpenNews startet mit 164 kuratierten Feeds in 6 Sprachen (u. a. Deutsch, Englisch, Französisch und Spanisch). Eigene RSS- und Atom-Feeds kannst du hinzufügen, per OPML importieren und exportieren.',
  },
  {
    question: 'Wie kann ich die Android-App testen?',
    answer: 'Tritt mit deinem Google-Konto der offiziellen Google-Testergruppe bei und öffne danach den Play-Store-Testlink im Bereich „Installieren“ auf der Startseite. Anschließend kannst du die App regulär über Google Play laden und erhältst automatische Updates.',
  },
  {
    question: 'Funktioniert OpenNews auch auf dem iPhone, iPad oder Desktop?',
    answer: 'Ja. Über die Web-App unter /app/ läuft OpenNews als schnelle Progressive Web App (PWA) auf iOS, iPadOS, macOS, Windows und Linux – inklusive Installation auf dem Homescreen. Die native Android-App kommt aus dem Play Store.',
  },
  {
    question: 'Funktioniert OpenNews offline und mit Homescreen-Widget?',
    answer: 'Ja. Mit dem Offline-Paket lädst du bis zu 25 Artikel zum Mitnehmen herunter und liest sie ohne Netz. Auf Android zeigt das Homescreen-Widget deine wichtigsten Meldungen, ohne die App zu öffnen.',
  },
  {
    question: 'Werden Paywalls und Verlagsrechte respektiert?',
    answer: 'Ausdrücklich ja. OpenNews umgeht keine Bezahlschranken. Der optionale Lesemodus bereitet ausschließlich frei zugängliche Artikel sauber auf und verlinkt immer direkt zum ursprünglichen Verlag.',
  },
  {
    question: 'Kann ich meine Daten löschen oder ein Backup machen?',
    answer: 'Ja. Interessen zurücksetzen, Leseverlauf löschen oder die App-Daten in den Android-Einstellungen entfernen geht jederzeit. Ein Backup deiner Einstellungen und Lesezeichen kannst du als Datei exportieren und wieder importieren – alles lokal, ohne Konto.',
  },
];

export const faqEntriesEn: FaqEntry[] = [
  {
    question: 'What makes OpenNews different from other news apps?',
    answer: 'OpenNews works without opaque recommendation algorithms and without user tracking. You choose your sources in up to six languages yourself, related articles appear neatly bundled, and live radio and video clips are built in.',
  },
  {
    question: 'Does OpenNews cost anything, or do I need an account?',
    answer: 'No. OpenNews is free and open source, and it works instantly without signing up. Your sources, bookmarks and settings stay on your device.',
  },
  {
    question: 'Which languages and how many sources does OpenNews support?',
    answer: 'OpenNews starts with 164 curated feeds in 6 languages (including German, English, French and Spanish). You can add your own RSS and Atom feeds and import or export them via OPML.',
  },
  {
    question: 'Does OpenNews work on iPhone, iPad or desktop?',
    answer: 'Yes. The web app at /app/ runs as a progressive web app (PWA) on iOS, iPadOS, macOS, Windows and Linux, including home-screen installation. The native Android app is distributed via Google Play.',
  },
  {
    question: 'Are paywalls and publisher rights respected?',
    answer: 'Explicitly yes. OpenNews never bypasses paywalls. The optional reader mode prepares freely accessible articles only and always links straight back to the original publisher.',
  },
];

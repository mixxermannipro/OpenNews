import { productData } from './productData.ts';
import { site } from './site.ts';

export interface FaqEntry {
  question: string;
  answer: string;
}

const {
  sourcesCount,
  languageCount,
  languages,
  starterPacksCount,
  radioCount,
  offlinePackMax,
  license,
} = productData;

const langListDe = languages.map((l) => l.nameDe).join(', ');
const langListEn = languages.map((l) => l.nameEn).join(', ');
const offlineSentenceDe = offlinePackMax
  ? `Mit dem Offline-Paket lädst du bis zu ${offlinePackMax} Artikel zum Mitnehmen herunter und liest sie ohne Netz.`
  : 'Mit dem Offline-Paket lädst du aktuelle Artikel zum Mitnehmen herunter und liest sie ohne Netz.';
const offlineSentenceEn = offlinePackMax
  ? `With the offline reading pack you can download up to ${offlinePackMax} recent articles and read without an internet connection.`
  : 'With the offline reading pack you can download recent articles and read without an internet connection.';

const androidAnswerDe = site.playStoreUrl
  ? 'Lade OpenNews für Android direkt über Google Play. Für Browser, Desktop, iPhone und iPad startet sofort die Web-App unter /app/ als Progressive Web App (PWA).'
  : 'Die Android-App läuft aktuell im geschlossenen Test über Google Play (keine offene Store-Freigabe). Tritt zuerst der Google-Testergruppe bei und öffne danach den Play-Testlink im Bereich „Starten“ – alternativ nutzt du direkt die Web-App unter /app/.';

const androidAnswerEn = site.playStoreUrl
  ? 'Install the native Android app via Google Play. On browsers, desktop, iPhone and iPad, the web app at /app/ works immediately as a Progressive Web App (PWA).'
  : 'The Android app is currently in closed testing on Google Play (not yet publicly listed on the Play Store). Join the Google tester group first and then open the Play testing link in the Get Started section – or launch the web app at /app/ right away.';

/* Single source for /faq/, the landing FAQ accordion and FAQPage JSON-LD. */
export const faqEntriesDe: FaqEntry[] = [
  {
    question: 'Was unterscheidet OpenNews von anderen Nachrichten-Apps?',
    answer: `OpenNews arbeitet ohne intransparente Empfehlungs-Algorithmen, ohne Werbung und ohne Nutzertracking. Du wählst aus ${sourcesCount} kuratierten Feeds in ${languageCount} Sprachen oder eigenen RSS-/Atom-Quellen, vergleichst verwandte Berichte im Zero-API-Perspektivenvergleich und hörst ${radioCount} Live-Radiosender direkt in der App.`,
  },
  {
    question: 'Kostet OpenNews etwas oder brauche ich ein Konto?',
    answer: `Nein. OpenNews ist kostenlos, Open Source (${license}) und startet ohne Anmeldung. Quellenwahl, Lesezeichen, Verlauf und Einstellungen werden lokal auf deinem Gerät gespeichert.`,
  },
  {
    question: 'Wie werden Feeds im Web und auf Android abgerufen?',
    answer: 'Auf Android lädt die App Feeds, Bilder und optionale Volltexte direkt von den jeweiligen Quellen. In der Web-App ruft ein OpenNews-Server (Cloudflare Pages Functions) die Feeds für deinen Browser ab – er sieht technisch deine IP-Adresse und abonnierte Feed-URLs, schreibt aber keine Zugriffsprotokolle und speichert keine Inhalte.',
  },
  {
    question: 'Welche Sprachen und Quellen unterstützt OpenNews?',
    answer: `Der Katalog umfasst ${sourcesCount} vorkonfigurierte Feeds und ${starterPacksCount} Starterpakete in ${languageCount} Sprachen (${langListDe}). Eigene RSS-, Atom-, JSON- und Podcast-Feeds fügst du jederzeit hinzu oder übernimmst sie per OPML-Import und -Export.`,
  },
  {
    question: 'Wie nutze ich OpenNews auf Android, iPhone, iPad oder Desktop?',
    answer: `Über /app/ läuft OpenNews als schnelle Web-App (PWA) auf Desktop, Android, iPhone und iPad (in Safari über „Zum Home-Bildschirm“); eine native iOS-App oder ein iOS-Widget gibt es derzeit nicht. ${androidAnswerDe}`,
  },
  {
    question: 'Werden Paywalls und Verlagsrechte respektiert?',
    answer: 'Ausdrücklich ja. OpenNews umgeht keine Bezahlschranken. Der Lesemodus lädt Volltexte nur bei frei zugänglichen oder per Opt-in freigegebenen Quellen, respektiert Verlags-Opt-outs und verlinkt immer direkt zum Original.',
  },
  {
    question: 'Funktioniert OpenNews offline und mit Android-Widget?',
    answer: `Ja. ${offlineSentenceDe} Auf Android zeigt das konfigurierbare Homescreen-Widget deine Meldungen direkt auf dem Startbildschirm.`,
  },
  {
    question: 'Kann ich ein Backup erstellen oder Geräte abgleichen?',
    answer: 'Ja. Alle Abos, Ordner, Lesezeichen und Einstellungen lassen sich lokal als JSON-Datei (optional mit Passphrase verschlüsselt) sichern – API-Schlüssel werden nie exportiert. Im eigenen Heim-WLAN steht zudem ein optionaler Geräte-Abgleich ohne Cloud bereit.',
  },
];

/* Exact same 6 entries rendered visibly on / and emitted into / JSON-LD FAQPage. */
export const landingFaqEntriesDe: FaqEntry[] = [
  faqEntriesDe[0],
  faqEntriesDe[1],
  faqEntriesDe[2],
  faqEntriesDe[3],
  faqEntriesDe[4],
  faqEntriesDe[5],
];

/* Exact same 6 entries rendered visibly on /en/ and emitted into /en/ JSON-LD FAQPage. */
export const faqEntriesEn: FaqEntry[] = [
  {
    question: 'What makes OpenNews different from other news apps?',
    answer: `OpenNews works without opaque recommendation algorithms, ads or user tracking. Choose from ${sourcesCount} curated feeds in ${languageCount} languages or add your own RSS/Atom feeds, compare perspectives across outlets without an API key, and listen to ${radioCount} live radio stations.`,
  },
  {
    question: 'Does OpenNews cost anything, or do I need an account?',
    answer: `No. OpenNews is free, open source (${license}) and requires no account. Your sources, bookmarks, reading history and preferences are stored locally on your device.`,
  },
  {
    question: 'How are feeds fetched on Android vs. the web app?',
    answer: 'On Android, the app fetches feeds, cover images and optional full texts directly from each publisher. In the web app, an OpenNews server (Cloudflare Pages Functions) fetches feeds for your browser – technically seeing your IP address and subscribed feed URLs during the request, without writing access logs or storing content.',
  },
  {
    question: 'Which languages and sources are included?',
    answer: `OpenNews ships with ${sourcesCount} preconfigured feeds and ${starterPacksCount} starter packs across ${languageCount} languages (${langListEn}). You can add custom RSS, Atom, JSON or podcast feeds and import or export OPML lists anytime.`,
  },
  {
    question: 'How can I use OpenNews on Android, iPhone, iPad or desktop?',
    answer: `The web app at /app/ works immediately as a Progressive Web App (PWA) on desktop browsers, Android, iPhone and iPad (via Safari “Add to Home Screen”); there is currently no native iOS app or iOS widget. ${androidAnswerEn}`,
  },
  {
    question: 'Are paywalls and publisher rights respected?',
    answer: 'Explicitly yes. OpenNews never bypasses paywalls. Reader mode only loads full texts from freely accessible or opted-in sources, honours publisher opt-outs and always links directly back to the original article.',
  },
];

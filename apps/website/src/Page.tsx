import type { ReactNode } from 'react';
import { LandingPage } from './LandingPage.tsx';
import { EnglishPage } from './EnglishPage.tsx';
import type { Route } from './content/meta.ts';
import { faqEntriesDe } from './content/faq.ts';
import { changelogEntries } from './content/changelog.ts';
import { productData } from './content/productData.ts';
import { isPreview, site } from './content/site.ts';

const LINK_RE = /((?:https:\/\/)?(?:cloudflare\.com|policies\.google\.com|developers\.google\.com|lda\.bayern\.de|opennews-app\.pages\.dev)[^\s),]*[a-zA-Z0-9/#?=_-])/g;

function linkify(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  for (const match of text.matchAll(LINK_RE)) {
    const start = match.index ?? 0;
    if (start > lastIndex) parts.push(text.slice(lastIndex, start));
    const token = match[0];
    const href = token.startsWith('https://') ? token : `https://${token}`;
    parts.push(<a key={`${start}-${token}`} href={href} target="_blank" rel="noopener noreferrer">{token}</a>);
    lastIndex = start + token.length;
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts;
}

function NoticeBlocks({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).map(block => block.trim()).filter(Boolean);
  return <>
    {blocks.map((block, index) => {
      const lines = block.split('\n');
      if (lines.length >= 2 && lines[0].length <= 80 && !lines[0].endsWith('.')) {
        return <section key={index} className="notice-section">
          <h3>{lines[0]}</h3>
          <p>{linkify(lines.slice(1).join(' '))}</p>
        </section>;
      }
      return <p key={index} className="notice-text">{linkify(block)}</p>;
    })}
  </>;
}

function Arrow() {
  return <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6" /></svg>;
}

function Brand() {
  return <a className="brand" href="/"><img src="/icon-192.png" alt="" width="32" height="32" />OpenNews</a>;
}

function Legal({ path }: { path: Exclude<Route, '/' | '/en/' | '/en/features/'> }) {
  const { operator } = site;
  const email = site.contactEmail ? <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a> : null;
  const emailPending = 'Die öffentliche Kontaktadresse wird vor der Veröffentlichung ergänzt.';
  const {
    version,
    license,
    sourcesCount,
    languageCount,
    languages,
    starterPacksCount,
    radioCount,
    offlinePackMax,
  } = productData;
  const languageNamesDe = languages.map((l) => l.nameDe).join(', ');
  const offlineSentence = offlinePackMax
    ? `Mit dem Offline-Paket lädst du bis zu ${offlinePackMax} Artikel zum Mitnehmen herunter und liest sie ohne Netz.`
    : 'Mit dem Offline-Paket lädst du aktuelle Artikel zum Mitnehmen herunter und liest sie ohne Netz.';

  let title: string;
  let content: ReactNode;
  if (path === '/impressum/') {
    title = 'Impressum';
    content = isPreview ? <p>Die bestätigten Betreiberangaben werden vor der Veröffentlichung ergänzt. Fragen kannst du über die <a href="/kontakt/">Kontaktseite</a> stellen.</p> : <>
      <p className="legal-meta">App-Paket: <code>io.opennews.app</code></p>
      <h2>Betreiber der Website und App</h2>
      <address>{operator.name}<br />{operator.street}<br />{operator.postalCode} {operator.city}<br />{operator.country}</address>
      <h2>Kontakt</h2><p>{email}{operator.phone && <><br />{operator.phone}</>}</p>
      {operator.additionalDetails && <p className="notice-text">{operator.additionalDetails}</p>}
    </>;
  } else if (path === '/datenschutz/') {
    title = 'Datenschutz';
    content = <>
      <p className="legal-meta">Package ID: <code>io.opennews.app</code> · Stand / Effective Date: 2026-12-12 · Version 1.0 – dieselbe Fassung wie <code>docs/legal/datenschutz.md</code> im Projektarchiv</p>
      <h2>Diese Website</h2>
      {isPreview ? <>
        <p>Diese Vorschau speichert deine manuell gewählte Darstellung im Browser. Mit der Auswahl „System“ entfernst du diese Einstellung wieder.</p>
        <h3>Verantwortlicher</h3>
        <p>Verantwortlich für Website und App ist Manuel Blasaditsch, Betreiber des OpenNews-Projekts. Ladungsfähige Anschrift und Kontakt stehen im <a href="/impressum/">Impressum</a>.</p>
        <h3>Hosting bei Cloudflare Pages</h3>
        <p>Beim Aufruf stellt Cloudflare Pages die Website bereit (Cloudflare, Inc., USA; weltweites Edge-Netz, auch in der EU). Cloudflare verarbeitet dabei technische Verbindungsdaten wie deine IP-Adresse, Uhrzeit und aufgerufene Adresse für den sicheren Betrieb (Art. 6 Abs. 1 lit. f DSGVO); sie werden in der Regel nach wenigen Tagen bis Wochen gelöscht.</p>
        <p>Unsere Server-Anwendung führt keine Zugriffsprotokolle und setzt keine Tracking-Cookies. Cloudflare verarbeitet Verbindungsdaten (IP-Adresse, Uhrzeit, aufgerufene Adresse) für den sicheren Betrieb (Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO) und löscht sie in der Regel nach wenigen Tagen bis Wochen. Cloudflare, Inc. sitzt in den USA und betreibt ein weltweites Netz, auch in der EU.</p>
        <h3>Kontaktaufnahme per E-Mail</h3>
        <p>Wenn du uns schreibst, verwenden wir deine E-Mail-Adresse und den Inhalt deiner Nachricht, um dein Anliegen zu bearbeiten und dir zu antworten. Wir speichern die Nachricht, bis dein Anliegen erledigt ist, soweit keine gesetzlichen Aufbewahrungspflichten gelten.</p>
        <p>Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Bearbeitung deiner Anfrage). GitHub Issues werden bei GitHub (USA) verarbeitet.</p>
        <h3>Deine Rechte</h3>
        <p>Du kannst Auskunft über deine personenbezogenen Daten verlangen und falsche Daten berichtigen lassen. Unter den gesetzlichen Voraussetzungen kannst du die Löschung oder Einschränkung der Verarbeitung verlangen, deine Daten übertragen lassen oder der Verarbeitung widersprechen. Eine erteilte Einwilligung kannst du für die Zukunft widerrufen.</p>
        <h3>Beschwerde bei einer Aufsichtsbehörde</h3>
        <p>Wenn du glaubst, dass deine Daten rechtswidrig verarbeitet werden, kannst du dich bei einer Datenschutzaufsichtsbehörde beschweren. Das ist zum Beispiel bei der Behörde an deinem Wohnort möglich.</p>
      </> : <>
        <p>Verantwortlich ist der im <a href="/impressum/">Impressum</a> genannte Betreiber.</p>
        <p>Eine manuell gewählte Darstellung speichert die Website im lokalen Speicher deines Browsers. Mit der Auswahl „System“ entfernst du diese Einstellung wieder.</p>
        <NoticeBlocks text={site.privacyNotice} />
      </>}
      <h2>Die OpenNews-App</h2>
      <p>Quellen, Interessen, Leseverlauf, Lesezeichen und Einstellungen sind auf deinem Gerät gespeichert. Du kannst die Interessen zurücksetzen und die Daten im Browser oder in den Android-Einstellungen löschen.</p>
      <p>Android ruft Feeds direkt ab. Die Web-App nutzt dafür einen OpenNews-Server – er sieht dabei IP-Adresse und abonnierte Quellen, speichert aber keine Zugriffsprotokolle; fällt er aus, lädt die App nicht automatisch direkt nach (Direkt-Abruf nur mit deiner ausdrücklichen Bestätigung in den Datenschutz-Einstellungen). Quellen und externe Medien können beim Aufruf technische Verbindungsdaten erhalten. Optionale Dienste wie externe KI oder Android-Übersetzung haben eigene Datenflüsse. Im Transparenz-Log (Profil → Datenschutz) siehst du lokal, wann zuletzt was wohin ging. Die vollständige Fassung steht in <code>docs/legal/datenschutz.md</code> (Version 1.0, Stand 2026-12-12).</p>
      <h2>Datenschutzkontakt</h2><p>{email ? <>Fragen zur Website oder App kannst du an {email} richten.</> : emailPending}</p>
      <h2>English – Privacy Policy</h2>
      <p><strong>OpenNews</strong> (<code>io.opennews.app</code>) is built around local-first news reading. It requires no user account, displays no advertising, and does not sell or track your reading habits.</p>
      <ul>
        <li><strong>On-device storage:</strong> Selected feeds, bookmarks, reactions, reading history, personalisation weights, widget state and optional diagnostic logs stay locally on your device. Android cloud backups are disabled; manual backups are user-initiated exports.</li>
        <li><strong>Feed &amp; media connections:</strong> On Android, RSS feeds, preview images, full-text articles and linked transcripts are fetched directly by your device. In the web app, our OpenNews server fetches feeds for you – it sees your IP address and subscribed source URLs, but stores no access logs (optional diagnostics: event type + hour only, max. 30 days). If the server is down, the web app does not fetch directly on its own; a direct fetch only happens if you explicitly enabled it in Privacy settings. Opening links or playing embedded media connects directly to the respective provider under their privacy policy. Version 1.0, effective 2026-12-12 – identical to <code>docs/legal/datenschutz.md</code> in the project repository.</li>
        <li><strong>Optional on-device &amp; external AI:</strong> On-device Android translation and local summarisation use Google ML Kit (which may download language models and send installation-scoped technical diagnostics to Google). External AI providers (such as Google Gemini, OpenAI, Anthropic, Mistral AI, OpenRouter or custom endpoints) are only contacted when you explicitly configure and trigger them.</li>
        <li><strong>Deletion &amp; contact:</strong> Reset interests or clear reading history inside OpenNews settings, or remove all app data via Android system settings. Privacy &amp; GDPR inquiries: {email ?? emailPending} (Operator details in <a href="/impressum/">Imprint</a>).</li>
      </ul>
    </>;
  } else if (path === '/kontakt/') {
    title = 'Kontakt';
    content = <>
      <p className="legal-meta">App-Paket: <code>io.opennews.app</code></p>
      <p>Hast du Feedback zu OpenNews, Fragen zur Veröffentlichung oder ein Datenschutzanliegen? {email ? <>Schreib an {email}.</> : emailPending}</p>
      <p>Wenn du einen Fehler meldest, helfen das Gerät, die App-Version und eine kurze Beschreibung, wie der Fehler auftritt.</p>
      <p>Informationen zum Betreiber findest du im <a href="/impressum/">Impressum</a>, Hinweise zur Datenverarbeitung im <a href="/datenschutz/">Datenschutz</a>.</p>
    </>;
  } else if (path === '/features/') {
    title = 'Funktionen';
    content = <>
      <p className="legal-meta">Version {version} · Kostenlos · Open Source ({license}) · Ohne Konto · Ohne Tracking</p>
      <h2>Deine Quellen, gebündelte Perspektiven</h2>
      <p>OpenNews startet mit {sourcesCount} kuratierten Feeds und {starterPacksCount} Starterpaketen in {languageCount} Sprachen ({languageNamesDe}). Verwandte Meldungen erscheinen gebündelt nebeneinander und lassen sich im Zero-API-Perspektivenvergleich gegenüberstellen, statt dich von einem einzigen Algorithmus füttern zu lassen. Eigene RSS-, Atom-, JSON- und Podcast-Feeds fügst du hinzu, per OPML importierst und exportierst du sie – und Quellen oder Begriffe, die nicht passen, schaltest du stumm.</p>
      <h2>Drei Startansichten &amp; Smart-Feeds</h2>
      <p>Heute kombiniert einen ruhigen Aufmacher mit dem 2-Minuten-Tagesbriefing, Für dich sortiert anhand lokal gelernter Gewichte auf deinem Gerät und Neueste bleibt streng chronologisch. Eigene Smart-Feeds bündeln Ansichten nach Quellen, Themen, Stichwörtern oder Ungelesen; mit „Frei lesbar“ blendest du Paywalls direkt aus.</p>
      <h2>Radio, Clips und Tagesüberblick</h2>
      <p>{radioCount} kuratierte HTTPS-Live-Radiosender, kurze Video-Clips und ein täglicher Audio-Überblick sind direkt eingebaut – inklusive Synchronisation mit Android Auto fürs Autofahren. Wer lieber rein textlich liest, blendet den Medienbereich mit einem Schalter aus.</p>
      <h2>Immer griffbereit</h2>
      <p>Das Android-Homescreen-Widget zeigt deine wichtigsten Meldungen, ohne die App zu öffnen. {offlineSentence} Auf iPhone und iPad läuft OpenNews als Progressive Web App unter /app/ (eine native iOS-App oder ein iOS-Widget gibt es derzeit nicht).</p>
      <h2>Ein Reader, der Verlage respektiert</h2>
      <p>Der Lesemodus bereitet frei zugängliche und per Opt-in freigegebene Artikel sauber auf, entfernt beim Teilen Tracking-Parameter, erstellt auf Wunsch lokale Zitat-Karten (PNG) und verlinkt immer direkt zum ursprünglichen Verlag. Bezahlschranken werden niemals umgangen.</p>
      <h2>Privat von Grund auf</h2>
      <p>Kein Tracking, keine Werbung, kein Benutzerkonto. Quellen, Leseverlauf und Einstellungen bleiben auf deinem Gerät. Wie Abrufe im Web und auf Android ablaufen, liest du offen auf der <a href="/privatsphaere/">Privatsphäre-Seite</a>, Antworten auf häufige Fragen im <a href="/faq/">FAQ</a> – und was sich wann geändert hat, im <a href="/changelog/">Changelog</a>.</p>
    </>;
  } else if (path === '/privatsphaere/') {
    title = 'Privatsphäre';
    content = <>
      <p className="legal-meta">0 Tracker · Kein Konto · Keine Werbung · Offener Quellcode ({license})</p>
      <h2>Was OpenNews nicht tut</h2>
      <p>OpenNews enthält kein Nutzer-Tracking, keine Werbenetzwerke und keine Analytics-Dienste. Es gibt kein Benutzerkonto und keine Cloud-Ablage deiner Lesegewohnheiten. Empfehlungen entstehen lokal auf deinem Gerät aus deinen eigenen Quellen – nicht aus einem zentralen Profil.</p>
      <h2>Was lokal auf deinem Gerät bleibt</h2>
      <p>Quellenwahl, Interessen, Leseverlauf, Lesezeichen, Ordner, Smart-Feeds und Einstellungen werden auf deinem Gerät gespeichert. Du kannst Interessen zurücksetzen, den Verlauf löschen und jederzeit eine JSON-Sicherung (optional mit Passphrase verschlüsselt) exportieren; ein optionaler Geräte-Abgleich funktioniert nach QR-Kopplung im eigenen Heim-WLAN ohne Cloud. Die vollständigen Hinweise stehen in der <a href="/datenschutz/">Datenschutzerklärung</a>.</p>
      <h2>Feed-Abrufe und optionale Dienste</h2>
      <p>Android lädt Feeds, Bilder und Streams direkt von den jeweiligen Quellen. In der Web-App ruft ein OpenNews-Server (Cloudflare Pages Functions) Feeds und opt-in Volltexte ab – er sieht technisch deine IP-Adresse und abonnierten Adressen, schreibt aber keine Zugriffsprotokolle und speichert keine Inhalte; ein Direkt-Abruf im Browser startet nur nach deiner ausdrücklichen Bestätigung. Im lokalen Transparenz-Log (Profil → Datenschutz) siehst du jederzeit, wann welche Anfrage wohin ging. Optionale KI- oder Vorlesedienste laufen ausschließlich, wenn du sie selbst einrichtest und nutzt.</p>
      <h2>Nachprüfbar, nicht nur versprochen</h2>
      <p>OpenNews ist Open Source ({license}). Der komplette Quellcode ist auf <a href={site.sourceUrl} target="_blank" rel="noopener noreferrer">GitHub</a> einsehbar – inklusive dieser Website und der Datenschutzhinweise.</p>
    </>;
  } else if (path === '/faq/') {
    title = 'Häufige Fragen';
    content = <>
      {faqEntriesDe.map((item) => <section className="notice-section" key={item.question}>
        <h3>{item.question}</h3>
        <p>{item.answer}</p>
      </section>)}
      <p>Etwas fehlt? Schreib uns über die <a href="/kontakt/">Kontaktseite</a> – oder schau in den <a href="/changelog/">Changelog</a> für alle Neuerungen.</p>
    </>;
  } else if (path === '/changelog/') {
    title = 'Changelog';
    content = <>
      <p className="legal-meta">Aktuelle Version: <code>{version}</code> (Build {productData.versionCode}) · {license}</p>
      <p>Alle wesentlichen Änderungen an OpenNews direkt aus den Release-Notizen – keine fremden Schlagzeilen. Den Changelog kannst du auch als <a href="/changelog.xml">Atom-Feed</a> abonnieren. Die vollständige technische Fassung liegt im <a href={`${site.sourceUrl}/blob/main/CHANGELOG.md`} target="_blank" rel="noopener noreferrer">Repository (CHANGELOG.md)</a>.</p>
      {changelogEntries.map((entry) => <section className="notice-section" key={entry.version} id={`v${entry.version}`}>
        <h2>Version {entry.version} – {entry.date}</h2>
        <p><strong>{entry.title}.</strong></p>
        <ul className="changelog-highlights">
          {entry.highlights.map((item, idx) => (
            <li key={idx}>
              {item.label ? <><strong>{item.label}:</strong> {item.text}</> : item.text}
            </li>
          ))}
        </ul>
      </section>)}
    </>;
  } else {
    title = 'Seite nicht gefunden';
    content = <p>Hier gibt es keine Seite. Auf der <a href="/">Startseite</a> findest du den App-Einblick und den aktuellen Status.</p>;
  }
  return <article className="wrap prose"><h1>{title}</h1>{content}</article>;
}

export function Page({ path }: { path: Route }) {
  if (path === '/') return <LandingPage locale="de" />;
  if (path === '/en/' || path === '/en/features/') return <EnglishPage path={path} />;
  return <>
    <a href="#inhalt" className="skip">Zum Inhalt springen</a>
    <header className="header"><div className="wrap header-inner">
      <Brand />
      <nav aria-label="Hauptnavigation">
        <a href="/features/">Funktionen</a><a href="/privatsphaere/">Privatsphäre</a><a href="/faq/">FAQ</a><a href="/changelog/">Changelog</a><a href="/en/">English</a>
      </nav>
      {site.webAppUrl ? (
        <a className="button nav-action" href={site.webAppUrl}>Web-App <Arrow /></a>
      ) : (
        <a className="button nav-action" href="/#installieren">App-Status <Arrow /></a>
      )}
    </div></header>
    <main id="inhalt" tabIndex={-1}><Legal path={path} /></main>
    <footer className="wrap footer">
      <div><Brand /><p>Nachrichten aus deinen Quellen.</p></div>
      <nav aria-label="Weitere Links">
        <a href="/features/">Funktionen</a><a href="/privatsphaere/">Privatsphäre</a><a href="/faq/">FAQ</a><a href="/changelog/">Changelog</a>
        <a href="/changelog.xml">Atom-Feed</a>
        <a href="/kontakt/">Kontakt</a><a href="/datenschutz/">Datenschutz</a><a href="/impressum/">Impressum</a>
        <a href="/en/">English</a><a href={site.sourceUrl} target="_blank" rel="noopener noreferrer">Quellcode</a><a href={`${site.sourceUrl}/blob/main/LICENSE`} target="_blank" rel="noopener noreferrer">Lizenz</a>
      </nav>
      <label hidden>Darstellung <select id="theme"><option value="system">System</option><option value="dark">Dunkel</option><option value="light">Hell</option></select></label>
    </footer>
  </>;
}

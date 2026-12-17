import { productData } from '../content/productData.ts';
import { repoUrl, type Locale } from './shared.tsx';

export function PrivacySection({ locale = 'de' }: { locale?: Locale }) {
  const isEn = locale === 'en';
  const { license } = productData;

  const tableRows = isEn
    ? [
        ['Source control', '100% self-chosen (RSS/Atom/OPML)', 'Algorithmically curated', 'Algorithm-driven'],
        ['Account & tracking', 'None (no analytics, no ads)', 'Ad & usage profiling', 'Extensive cross-site tracking'],
        ['Network transparency', 'Android direct · Web via OpenNews server without access logs', 'Opaque server proxies', 'Proprietary platforms'],
        ['Local storage & export', 'Bookmarks, feeds & history on device; JSON backup', 'Tied to cloud account', 'Locked in platform'],
        ['Source code', `Open source (${license})`, 'Proprietary', 'Proprietary'],
      ]
    : [
        ['Quellenkontrolle', '100 % selbst gewählt (RSS/Atom/OPML)', 'Vorausgewählt & gemischt', 'Algorithmus-gesteuert'],
        ['Konto & Tracking', 'Keines (keine Werbung, keine Analytics)', 'Werbe- & Nutzungsprofile', 'Umfangreiches Tracking'],
        ['Netzwerk & Abruf', 'Android direkt · Web über OpenNews-Server ohne Zugriffslogs', 'Intransparente Server', 'Geschlossene Plattformen'],
        ['Daten & Sicherung', 'Lesezeichen, Verlauf & Abos lokal; JSON-Backup', 'Cloud-Konto erforderlich', 'Plattform-gebunden'],
        ['Quellcode', `Offen (${license})`, 'Proprietär', 'Proprietär'],
      ];

  return (
    <section
      id="datenschutz"
      className="py-20 sm:py-28 px-5 sm:px-8 border-b border-[var(--border-subtle)] scroll-mt-16"
    >
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center scroll-reveal">
          <div className="lg:col-span-7">
            <p className="editorial-kicker text-xs font-semibold uppercase tracking-[0.14em] mb-3">
              {isEn ? 'Privacy & Architecture' : 'Datenschutz & Transparenz'}
            </p>
            <h2 className="font-serif text-3xl sm:text-5xl leading-[1.06] tracking-tight text-[var(--text-primary)]">
              {isEn ? (
                <>
                  Local settings. <span className="italic text-[var(--text-secondary)]">Honest network paths.</span>
                </>
              ) : (
                <>
                  Lokale Daten. <span className="italic text-[var(--text-secondary)]">Ehrliche Datenwege.</span>
                </>
              )}
            </h2>
            <p className="mt-4 text-base text-[var(--text-secondary)] leading-relaxed max-w-2xl">
              {isEn
                ? 'Reading habits belong on your device — and privacy promises should explain every network request honestly rather than glossing over how the web works.'
                : 'Lesegewohnheiten gehören auf dein Gerät – und gute Datenschutzhinweise erklären offen, welche Verbindungen im Web und auf Android tatsächlich entstehen.'}
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="editorial-art-frame rounded-[24px] overflow-hidden">
              <img
                src="/art/editorial-privacy-vault.webp"
                alt={
                  isEn
                    ? 'Minimalist folded paper architecture illustrating local sanctuary'
                    : 'Minimalistische gefaltete Papier-Architektur als Symbol für lokale Datensicherheit'
                }
                width="960"
                height="720"
                loading="lazy"
                decoding="async"
                className="editorial-art-img w-full h-56 sm:h-64 object-cover block"
              />
            </div>
          </div>
        </div>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-8 pt-10 border-t border-[var(--border-subtle)] scroll-reveal">
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              {isEn ? 'On your device' : 'Lokal auf deinem Gerät'}
            </h3>
            <p className="mt-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
              {isEn
                ? 'Subscriptions, folders, reading history, personalisation weights and preferences stay locally on your device. Export an encrypted JSON backup anytime, or enable optional home-Wi-Fi sync via QR code without any cloud.'
                : 'Abos, Ordner, Verlauf, Interessen und Einstellungen bleiben lokal auf deinem Gerät. Sichere alles als optional verschlüsselte JSON-Datei oder nutze den optionalen QR-Abgleich im Heim-WLAN ohne Cloud.'}
            </p>
          </div>

          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              {isEn ? 'How feeds are fetched' : 'Feed-Abruf im Web & auf Android'}
            </h3>
            <p className="mt-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
              {isEn
                ? 'Android fetches feeds and streams directly from publishers. The web app routes feed and opt-in article requests through our OpenNews server (Cloudflare Pages Functions), which technically sees your IP and feed URLs but stores no access logs or content.'
                : 'Android ruft Feeds und Streams direkt bei den Quellen ab. In der Web-App lädt ein OpenNews-Server (Cloudflare Pages Functions) die Feeds – er sieht technisch IP und abonnierte Adressen, speichert aber keine Zugriffsprotokolle oder Inhalte.'}
            </p>
          </div>

          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              {isEn ? 'Verifiable open source' : 'Nachprüfbarer Quellcode'}
            </h3>
            <p className="mt-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
              {isEn
                ? `OpenNews is licensed under ${license}. Inspect the Transparency Log inside Settings → Privacy anytime to see what left your device, or audit every line of code on GitHub.`
                : `OpenNews steht unter ${license}. Im lokalen Transparenz-Log (Profil → Datenschutz) siehst du jederzeit, was wann wohin ging – und jeder Code-Pfad liegt offen auf GitHub.`}
            </p>
          </div>
        </div>

        <div className="mt-14 editorial-card rounded-[24px] p-5 sm:p-7 overflow-x-auto scroll-reveal">
          <table className="w-full text-left border-collapse text-sm min-w-[600px]">
            <thead>
              <tr className="border-b border-[var(--border-strong)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <th className="py-3.5 pr-5 font-medium">{isEn ? 'Criterion' : 'Kriterium'}</th>
                <th className="py-3.5 px-4 font-semibold text-[var(--text-primary)]">OpenNews</th>
                <th className="py-3.5 px-4 font-medium">{isEn ? 'Typical news apps' : 'Klassische News-Apps'}</th>
                <th className="py-3.5 pl-4 font-medium">{isEn ? 'Social feeds' : 'Soziale Netzwerke'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
              {tableRows.map(([label, opennews, traditional, social]) => (
                <tr key={label}>
                  <td className="py-3.5 pr-5 font-medium text-[var(--text-primary)]">{label}</td>
                  <td className="py-3.5 px-4 text-[var(--text-primary)] font-medium">{opennews}</td>
                  <td className="py-3.5 px-4">{traditional}</td>
                  <td className="py-3.5 pl-4">{social}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex flex-wrap gap-6 text-sm">
          <a href="/privatsphaere/" className="font-medium underline underline-offset-4 text-[var(--text-primary)] hover:text-[var(--editorial-accent)] transition-colors">
            {isEn ? 'Privacy architecture (German) →' : 'Privatsphäre im Detail →'}
          </a>
          <a href="/datenschutz/" className="font-medium underline underline-offset-4 text-[var(--text-primary)] hover:text-[var(--editorial-accent)] transition-colors">
            {isEn ? 'Privacy policy (DE & EN) →' : 'Vollständige Datenschutzerklärung →'}
          </a>
          <a href={repoUrl} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-4 text-[var(--text-primary)] hover:text-[var(--editorial-accent)] transition-colors">
            {isEn ? 'Inspect source on GitHub ↗' : 'Quellcode auf GitHub ↗'}
          </a>
        </div>
      </div>
    </section>
  );
}

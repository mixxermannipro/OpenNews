import { faqEntriesEn, landingFaqEntriesDe } from '../content/faq.ts';
import { productData } from '../content/productData.ts';
import { BrandMark, licenseUrl, repoUrl, webAppHref, type Locale } from './shared.tsx';

export function FaqAndFooterSection({ locale = 'de' }: { locale?: Locale }) {
  const isEn = locale === 'en';
  const faqItems = isEn ? faqEntriesEn : landingFaqEntriesDe;
  const { version, license } = productData;

  return (
    <>
      <section
        id="faq"
        className="py-20 sm:py-28 px-5 sm:px-8 border-b border-[var(--border-subtle)] scroll-mt-16"
      >
        <div className="max-w-3xl mx-auto">
          <div className="scroll-reveal">
            <p className="editorial-kicker text-xs font-semibold uppercase tracking-[0.14em] mb-3">
              {isEn ? 'Frequently Asked Questions' : 'Häufige Fragen'}
            </p>
            <h2 className="font-serif text-3xl sm:text-5xl leading-[1.06] tracking-tight text-[var(--text-primary)]">
              {isEn ? 'Clear answers.' : 'Klar beantwortet.'}
            </h2>
          </div>

          <div className="mt-10 scroll-reveal">
            {faqItems.map((entry, idx) => (
              <details
                key={entry.question}
                className="faq-item"
                open={idx === 0}
              >
                <summary className="faq-trigger py-4 flex items-center justify-between gap-4 text-left text-[15px] sm:text-base font-medium text-[var(--text-primary)]">
                  <span>{entry.question}</span>
                  <span className="faq-icon text-xl font-light text-[var(--text-muted)] shrink-0" aria-hidden="true">
                    +
                  </span>
                </summary>
                <p className="pb-5 pr-8 text-sm text-[var(--text-secondary)] leading-relaxed">
                  {entry.answer}
                </p>
              </details>
            ))}
          </div>

          <div className="mt-8 text-sm">
            <a
              href="/faq/"
              className="font-medium underline underline-offset-4 text-[var(--text-primary)] hover:text-[var(--editorial-accent)] transition-colors"
            >
              {isEn ? 'All questions & answers (German) →' : 'Alle Fragen und Antworten im Überblick →'}
            </a>
          </div>
        </div>
      </section>

      <section className="py-20 sm:py-28 px-5 sm:px-8">
        <div className="max-w-3xl mx-auto text-center scroll-reveal">
          <BrandMark
            alt="OpenNews"
            className="inline-block w-16 h-16 sm:w-20 sm:h-20 mb-7 shadow-lg rounded-[18px] overflow-hidden"
          />

          <h2 className="font-serif text-3xl sm:text-5xl leading-[1.06] tracking-tight text-[var(--text-primary)]">
            {isEn ? (
              <>
                Ready for news <span className="italic text-[var(--text-secondary)]">without the noise?</span>
              </>
            ) : (
              <>
                Bereit für Nachrichten <span className="italic text-[var(--text-secondary)]">ohne Lärm?</span>
              </>
            )}
          </h2>
          <p className="mt-4 text-base text-[var(--text-secondary)] max-w-lg mx-auto leading-relaxed">
            {isEn
              ? 'Launch OpenNews directly in your browser, join the Android closed test or inspect the code on GitHub.'
              : 'Öffne OpenNews direkt im Browser, teste die Android-App im geschlossenen Play-Test oder prüfe den Quellcode auf GitHub.'}
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <a
              href={webAppHref}
              className="btn-primary w-full sm:w-auto min-h-[48px] px-8 py-3 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <span>{isEn ? 'Open web app' : 'Web-App öffnen'}</span>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
              </svg>
            </a>
            <a
              href={repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary w-full sm:w-auto min-h-[48px] px-7 py-3 rounded-full text-sm font-medium inline-flex items-center justify-center gap-1.5"
            >
              <span>{isEn ? 'Open GitHub' : 'GitHub öffnen'}</span>
              <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </section>

      <footer className="border-t border-[var(--border-subtle)] py-12 px-5 sm:px-8 pb-28 md:pb-12">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-8 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2.5">
              <BrandMark
                alt="OpenNews"
                className="w-7 h-7 shrink-0 rounded-[7px] overflow-hidden"
              />
              <span className="font-semibold text-sm text-[var(--text-primary)]">OpenNews</span>
            </div>

            <nav aria-label="Footer-Links" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--text-secondary)]">
              <a href={webAppHref} className="hover:text-[var(--text-primary)] transition-colors py-1">
                {isEn ? 'Web app' : 'Web-App'}
              </a>
              <a href={isEn ? '/en/features/' : '/features/'} className="hover:text-[var(--text-primary)] transition-colors py-1">
                {isEn ? 'Features' : 'Funktionen'}
              </a>
              <a href="/privatsphaere/" className="hover:text-[var(--text-primary)] transition-colors py-1">
                {isEn ? 'Privacy' : 'Privatsphäre'}
              </a>
              <a href="/faq/" className="hover:text-[var(--text-primary)] transition-colors py-1">
                FAQ
              </a>
              <a href="/changelog/" className="hover:text-[var(--text-primary)] transition-colors py-1">
                Changelog
              </a>
              <a href="/changelog.xml" className="hover:text-[var(--text-primary)] transition-colors py-1">
                Atom-Feed
              </a>
              <a href={isEn ? '/' : '/en/'} className="hover:text-[var(--text-primary)] transition-colors py-1">
                {isEn ? 'Deutsch' : 'English'}
              </a>
              <a href="/datenschutz/" className="hover:text-[var(--text-primary)] transition-colors py-1">
                {isEn ? 'Privacy policy' : 'Datenschutz'}
              </a>
              <a href="/impressum/" className="hover:text-[var(--text-primary)] transition-colors py-1">
                {isEn ? 'Imprint' : 'Impressum'}
              </a>
              <a href="/kontakt/" className="hover:text-[var(--text-primary)] transition-colors py-1">
                {isEn ? 'Contact' : 'Kontakt'}
              </a>
              <a
                href={`${repoUrl}/blob/main/docs/legal/quellen-rechte.md`}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[var(--text-primary)] transition-colors py-1"
              >
                {isEn ? 'Sources & Rights' : 'Quellen & Rechte'}
              </a>
              <a
                href={repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[var(--text-primary)] transition-colors py-1"
              >
                {isEn ? 'Source code' : 'Quellcode'}
              </a>
            </nav>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <p>
              OpenNews v{version} · <a href={licenseUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{license}</a>
            </p>
            <p>
              {isEn
                ? 'Hosted on Cloudflare Pages · No tracking'
                : 'Gehostet auf Cloudflare Pages · Kein Tracking'}
            </p>
          </div>
        </div>
      </footer>

      <div
        id="mobile-sticky-cta"
        className="md:hidden fixed bottom-4 inset-x-4 z-40 translate-y-24 opacity-0 pointer-events-none transition-all duration-300"
      >
        <div className="header-glass rounded-full p-2 pl-4 shadow-xl border border-[var(--border-strong)] flex items-center justify-between gap-3">
          <span className="text-xs font-medium truncate text-[var(--text-primary)]">
            {isEn ? 'OpenNews in your browser' : 'OpenNews direkt öffnen'}
          </span>
          <a href={webAppHref} className="btn-primary min-h-[44px] px-4 py-2 rounded-full text-xs font-semibold shrink-0 inline-flex items-center">
            {isEn ? 'Web app' : 'Web-App'}
          </a>
        </div>
      </div>

      <div
        id="toast"
        role="status"
        aria-live="polite"
        className="fixed bottom-6 left-1/2 -translate-x-1/2 translate-y-12 opacity-0 pointer-events-none z-50 px-4 py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium shadow-xl transition-all duration-300"
      >
        {isEn ? 'Copied to clipboard' : 'In die Zwischenablage kopiert'}
      </div>
    </>
  );
}

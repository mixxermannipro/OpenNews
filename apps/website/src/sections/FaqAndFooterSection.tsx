import { faqEntriesDe } from '../content/faq.ts';
import { BrandMark, repoUrl, webAppHref } from './shared.tsx';

const LANDING_FAQ_INDICES = [0, 1, 3, 4, 6] as const;

export function FaqAndFooterSection() {
  const faqItems = LANDING_FAQ_INDICES.map(index => faqEntriesDe[index]);

  return (
    <>
      <section id="faq" className="py-24 sm:py-32 px-5 sm:px-8 border-t border-[var(--border-subtle)] scroll-mt-16">
        <div className="max-w-3xl mx-auto">
          <div className="reveal">
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--text-muted)] mb-3">Häufige Fragen</p>
            <h2 className="font-serif text-3xl sm:text-5xl leading-[1.08] tracking-tight">
              Klar beantwortet.
            </h2>
          </div>

          <div className="mt-12 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)] reveal">
            {faqItems.map((entry, idx) => {
              const isOpen = idx === 0;
              return (
                <div key={entry.question} className="faq-item" data-open={String(isOpen)}>
                  <button
                    type="button"
                    className="faq-trigger w-full py-5 flex items-center justify-between gap-4 text-left"
                    aria-expanded={isOpen}
                  >
                    <span className="text-[15px] sm:text-base font-medium">{entry.question}</span>
                    <span className="faq-icon text-xl font-light text-[var(--text-muted)] transition-transform duration-300 shrink-0">+</span>
                  </button>
                  <div className="faq-body">
                    <div className="overflow-hidden">
                      <p className="pb-5 text-sm text-[var(--text-secondary)] leading-relaxed">
                        {entry.answer}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="py-24 sm:py-32 px-5 sm:px-8 border-t border-[var(--border-subtle)]">
        <div className="max-w-3xl mx-auto text-center reveal">
          <BrandMark
            alt="OpenNews App-Icon"
            className="inline-block w-16 h-16 sm:w-20 sm:h-20 mb-7 shadow-xl rounded-[20px] overflow-hidden"
          />

          <h2 className="font-serif text-3xl sm:text-5xl lg:text-6xl leading-[1.06] tracking-tight">
            Bereit für Nachrichten <span className="italic text-[var(--text-secondary)]">ohne Lärm?</span>
          </h2>
          <p className="mt-4 text-base text-[var(--text-secondary)] max-w-lg mx-auto">
            Öffne OpenNews direkt im Browser, werde Android-Alpha-Tester oder schau dir das Projekt auf GitHub an.
          </p>

          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3">
            <a href={webAppHref} className="btn-primary btn-magnetic w-full sm:w-auto px-8 py-3.5 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2">
              <span>Web-App öffnen</span>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" /></svg>
            </a>
            <a href={repoUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-magnetic w-full sm:w-auto px-7 py-3.5 rounded-full text-sm font-medium inline-flex items-center justify-center gap-1.5">
              <span>GitHub öffnen</span>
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
              <span className="font-semibold text-sm">OpenNews</span>
            </div>

            <nav aria-label="Footer-Links" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[var(--text-secondary)]">
              <a href={webAppHref} className="hover:text-[var(--text-primary)] transition-colors">Web-App</a>
              <a href="/features/" className="hover:text-[var(--text-primary)] transition-colors">Funktionen</a>
              <a href="/privatsphaere/" className="hover:text-[var(--text-primary)] transition-colors">Privatsphäre</a>
              <a href="/faq/" className="hover:text-[var(--text-primary)] transition-colors">FAQ</a>
              <a href={repoUrl} target="_blank" rel="noopener noreferrer" className="hover:text-[var(--text-primary)] transition-colors">GitHub</a>
              <a href="/changelog/" className="hover:text-[var(--text-primary)] transition-colors">Changelog</a>
              <a href="/en/" className="hover:text-[var(--text-primary)] transition-colors">English</a>
              <a href="/datenschutz/" className="hover:text-[var(--text-primary)] transition-colors">Datenschutz</a>
              <a href="/impressum/" className="hover:text-[var(--text-primary)] transition-colors">Impressum</a>
              <a href="/kontakt/" className="hover:text-[var(--text-primary)] transition-colors">Kontakt</a>
              <a href={`${repoUrl}/blob/main/docs/legal/quellen-rechte.md`} target="_blank" rel="noopener noreferrer" className="hover:text-[var(--text-primary)] transition-colors">Quellen &amp; Rechte</a>
            </nav>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <p>OpenNews · Unabhängiges Open-Source-Projekt</p>
            <p>Gehostet auf Cloudflare Pages · Kein Tracking</p>
          </div>
        </div>
      </footer>

      <div id="mobile-sticky-cta" className="md:hidden fixed bottom-4 inset-x-4 z-40 translate-y-24 opacity-0 pointer-events-none transition-all duration-500 ease-spring">
        <div className="header-glass rounded-full p-2 pl-4 shadow-2xl border border-[var(--border-strong)] flex items-center justify-between gap-3">
          <span className="text-xs font-medium truncate">OpenNews direkt testen</span>
          <a href={webAppHref} className="btn-primary px-4 py-2 rounded-full text-xs font-semibold shrink-0">
            Web-App öffnen
          </a>
        </div>
      </div>

      <div id="toast" role="status" aria-live="polite" className="fixed bottom-6 left-1/2 -translate-x-1/2 translate-y-12 opacity-0 pointer-events-none z-50 px-4 py-2.5 rounded-full bg-[var(--text-primary)] text-[var(--bg-page)] text-xs font-medium shadow-xl transition-all duration-300">
        In die Zwischenablage kopiert
      </div>
    </>
  );
}

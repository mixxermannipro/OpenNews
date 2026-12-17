import { productData } from '../content/productData.ts';
import { BrandMark, repoUrl, webAppHref, type Locale } from './shared.tsx';

export function LandingHeader({ locale = 'de' }: { locale?: Locale }) {
  const isEn = locale === 'en';
  const navItems = isEn
    ? [
        { href: '#einblick', label: 'Overview' },
        { href: '#funktionen', label: 'Features' },
        { href: '#datenschutz', label: 'Privacy' },
        { href: '#installieren', label: 'Get started' },
        { href: '#faq', label: 'FAQ' },
      ]
    : [
        { href: '#einblick', label: 'Einblick' },
        { href: '#funktionen', label: 'Funktionen' },
        { href: '#datenschutz', label: 'Datenschutz' },
        { href: '#installieren', label: 'Starten' },
        { href: '#faq', label: 'FAQ' },
      ];

  return (
    <>
      <a href="#inhalt" className="skip">
        {isEn ? 'Skip to content' : 'Zum Inhalt springen'}
      </a>

      <header className="fixed top-0 inset-x-0 z-50 header-glass">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <a href="#top" className="flex items-center gap-2.5 group min-h-[44px] shrink-0">
              <BrandMark
                alt="OpenNews"
                className="relative w-8 h-8 shrink-0 rounded-[9px] overflow-hidden transition-transform duration-300 group-hover:scale-105"
              />
              <span className="font-semibold text-[15px] tracking-tight text-[var(--text-primary)] whitespace-nowrap">
                OpenNews
              </span>
            </a>

            <a
              href="/changelog/"
              className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors"
              title={isEn ? 'Release notes' : 'Versionshinweise'}
            >
              v{productData.version}
            </a>
          </div>

          <nav
            aria-label={isEn ? 'Main navigation' : 'Hauptnavigation'}
            className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[var(--text-secondary)]"
          >
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="hover:text-[var(--text-primary)] transition-colors py-2"
              >
                {item.label}
              </a>
            ))}
            <a
              href={isEn ? '/' : '/en/'}
              hrefLang={isEn ? 'de' : 'en'}
              className="hover:text-[var(--text-primary)] transition-colors py-2 border-l border-[var(--border-subtle)] pl-5"
            >
              {isEn ? 'Deutsch' : 'English'}
            </a>
          </nav>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <a
              href={repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={isEn ? 'OpenNews on GitHub' : 'OpenNews auf GitHub'}
              title={isEn ? 'OpenNews on GitHub' : 'OpenNews auf GitHub'}
              className="hidden sm:inline-flex w-11 h-11 rounded-full items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
            >
              <svg className="w-[18px] h-[18px]" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                />
              </svg>
            </a>

            <button
              id="theme-toggle"
              type="button"
              aria-label={isEn ? 'Switch color theme' : 'Darstellung wechseln'}
              title={isEn ? 'Light / Dark mode' : 'Hell / Dunkel wechseln'}
              className="w-11 h-11 rounded-full inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
            >
              <svg className="w-[18px] h-[18px] hidden dark:block" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path strokeLinecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" />
              </svg>
              <svg className="w-[18px] h-[18px] block dark:hidden" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            </button>

            <a
              href={webAppHref}
              className="btn-primary min-h-[44px] px-4 rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>{isEn ? 'Web app' : 'Web-App'}</span>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
              </svg>
            </a>

            <details id="mobile-menu-details" className="md:hidden">
              <summary
                aria-label={isEn ? 'Open navigation menu' : 'Menü öffnen'}
                className="mobile-menu-summary w-11 h-11 rounded-full inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" d="M4 7h16M4 17h16" />
                </svg>
              </summary>
              <div className="mobile-menu-panel px-5 py-4 space-y-1">
                {navItems.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    className="mobile-nav-link flex items-center min-h-[44px] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    {item.label}
                  </a>
                ))}
                <a
                  href="/changelog/"
                  className="mobile-nav-link flex items-center min-h-[44px] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Changelog (v{productData.version})
                </a>
                <a
                  href={repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mobile-nav-link flex items-center min-h-[44px] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  GitHub Repository ↗
                </a>
                <a
                  href={isEn ? '/' : '/en/'}
                  hrefLang={isEn ? 'de' : 'en'}
                  className="mobile-nav-link flex items-center min-h-[44px] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  {isEn ? 'Deutsche Version' : 'English'}
                </a>
              </div>
            </details>
          </div>
        </div>
      </header>
    </>
  );
}

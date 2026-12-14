import { BrandMark, repoUrl, webAppHref } from './shared.tsx';

export function LandingHeader() {
  return (
    <header className="fixed top-0 inset-x-0 z-50 header-glass">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
        <a href="#top" className="flex items-center gap-2.5 group focus:outline-none">
          <BrandMark
            alt="OpenNews Logo"
            className="relative w-8 h-8 shrink-0 rounded-[9px] overflow-hidden transition-transform duration-500 ease-spring group-hover:scale-105"
          />
          <span className="font-semibold text-[15px] tracking-tight">OpenNews</span>
        </a>

        <nav aria-label="Hauptnavigation" className="hidden md:flex items-center gap-7 text-[13px] font-medium text-[var(--text-secondary)]">
          <a href="#funktionen" className="hover:text-[var(--text-primary)] transition-colors">Funktionen</a>
          <a href="#datenschutz" className="hover:text-[var(--text-primary)] transition-colors">Datenschutz</a>
          <a href="#installieren" className="hover:text-[var(--text-primary)] transition-colors">Installieren</a>
          <a href="#faq" className="hover:text-[var(--text-primary)] transition-colors">FAQ</a>
        </nav>

        <div className="flex items-center gap-2">
          <a href={repoUrl} target="_blank" rel="noopener noreferrer" aria-label="OpenNews auf GitHub" title="OpenNews auf GitHub" className="w-9 h-9 rounded-full inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors">
            <svg className="w-[18px] h-[18px]" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" /></svg>
          </a>

          <button id="theme-toggle" type="button" aria-label="Darstellung wechseln" title="Hell / Dunkel wechseln" className="w-9 h-9 rounded-full inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors">
            <svg className="w-[18px] h-[18px] hidden dark:block" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" /><path strokeLinecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" /></svg>
            <svg className="w-[18px] h-[18px] block dark:hidden" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
          </button>

          <a href={webAppHref} className="btn-primary btn-magnetic h-9 px-4 rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap">
            <span>Web-App</span>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" /></svg>
          </a>

          <button id="mobile-menu-btn" type="button" aria-label="Menü öffnen" aria-expanded="false" className="md:hidden w-9 h-9 rounded-full inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path strokeLinecap="round" d="M4 7h16M4 17h16" /></svg>
          </button>
        </div>
      </div>

      <div id="mobile-menu" className="hidden md:hidden border-t border-[var(--border-subtle)] bg-[var(--bg-page)]/95 backdrop-blur-xl px-5 py-4 space-y-2">
        <a href="#funktionen" className="mobile-nav-link block py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Funktionen</a>
        <a href="#datenschutz" className="mobile-nav-link block py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Datenschutz</a>
        <a href="#installieren" className="mobile-nav-link block py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Installieren</a>
        <a href="#faq" className="mobile-nav-link block py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">FAQ</a>
        <a href={repoUrl} target="_blank" rel="noopener noreferrer" className="mobile-nav-link block py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">GitHub Repository ↗</a>
      </div>
    </header>
  );
}

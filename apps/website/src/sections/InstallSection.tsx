import { repoUrl, webAppHref } from './shared.tsx';

export function InstallSection() {
  const webAppDisplay = (() => {
    try {
      const parsed = new URL(webAppHref);
      return `${parsed.host}${parsed.pathname}`;
    } catch {
      return webAppHref;
    }
  })();

  return (
    <section id="installieren" className="py-24 sm:py-32 px-5 sm:px-8 border-t border-[var(--border-subtle)] scroll-mt-16">
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl reveal">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--text-muted)] mb-3">Verfügbarkeit</p>
          <h2 className="font-serif text-3xl sm:text-5xl leading-[1.08] tracking-tight">
            Sofort im Browser. <span className="italic text-[var(--text-secondary)]">Oder als Android-App.</span>
          </h2>
          <p className="mt-4 text-base text-[var(--text-secondary)] leading-relaxed">
            Starte direkt ohne Installation über die Web-App oder sichere dir den Zugang zur nativen Android-App im geschlossenen Alpha-Test.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="reveal surface-card rounded-[28px] p-7 sm:p-9 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-xs font-medium text-[var(--text-muted)]">Desktop · iOS · Android · Tablet</span>
                <span className="text-xs font-medium text-[var(--text-primary)] px-2.5 py-1 rounded-full bg-black/[0.05] dark:bg-white/[0.07]">Sofort verfügbar</span>
              </div>
              <h3 className="mt-4 text-2xl font-semibold tracking-tight">Web-App &amp; PWA</h3>
              <p className="mt-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
                Läuft blitzschnell direkt unter <span className="text-[var(--text-primary)]">{webAppDisplay}</span> und lässt sich wie eine native App auf deinem Startbildschirm installieren.
              </p>

              <div className="mt-6 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4">
                <div className="flex items-center gap-1.5 mb-3">
                  <button type="button" data-pwa="ios" className="pwa-tab px-3 py-1 rounded-full text-xs font-medium bg-[var(--text-primary)] text-[var(--bg-page)] transition-all">iOS Safari</button>
                  <button type="button" data-pwa="desktop" className="pwa-tab px-3 py-1 rounded-full text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all">Desktop</button>
                  <button type="button" data-pwa="android" className="pwa-tab px-3 py-1 rounded-full text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all">Android Chrome</button>
                </div>
                <p id="pwa-guide-text" className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Öffne die Web-App in Safari, tippe auf das Teilen-Symbol und wähle „Zum Home-Bildschirm“. OpenNews startet danach im Vollbild ohne Browserleiste.
                </p>
              </div>
            </div>

            <div className="mt-7">
              <a href={webAppHref} className="btn-primary btn-magnetic w-full py-3.5 px-6 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2">
                <span>Web-App jetzt öffnen</span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" /></svg>
              </a>
            </div>
          </div>

          <div className="reveal reveal-delay-1 surface-card rounded-[28px] p-7 sm:p-9 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-xs font-medium text-[var(--text-muted)]">Google Play · Widget · Android Auto</span>
                <span className="text-xs font-medium text-[var(--text-secondary)] px-2.5 py-1 rounded-full border border-[var(--border-subtle)]">Closed Alpha</span>
              </div>
              <h3 className="mt-4 text-2xl font-semibold tracking-tight">Android-App testen</h3>
              <p className="mt-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
                Die native Android-App befindet sich aktuell im geschlossenen Alpha-Test im Google Play Store. In zwei kurzen Schritten bist du dabei:
              </p>

              <ol className="mt-6 space-y-3 text-sm">
                <li className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">1</span>
                  <div className="text-xs sm:text-[13px]">
                    <p className="font-medium text-[var(--text-primary)]">Testergruppe beitreten</p>
                    <p className="text-[var(--text-secondary)] mt-0.5">Tritt mit deinem Google-Konto der offiziellen Google-Testergruppe bei.</p>
                  </div>
                </li>
                <li className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">2</span>
                  <div className="text-xs sm:text-[13px]">
                    <p className="font-medium text-[var(--text-primary)]">Über Google Play installieren</p>
                    <p className="text-[var(--text-secondary)] mt-0.5">Öffne anschließend den Play-Store-Testlink und lade OpenNews direkt aufs Smartphone.</p>
                  </div>
                </li>
              </ol>
            </div>

            <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a href="https://groups.google.com/g/mixxermannipro-testers" target="_blank" rel="noopener noreferrer" className="btn-secondary py-3 px-4 rounded-full text-xs sm:text-[13px] font-medium inline-flex items-center justify-center gap-1.5">
                <span>1. Testergruppe</span>
                <span aria-hidden="true">↗</span>
              </a>
              <a href="https://play.google.com/apps/testing/io.opennews.app" target="_blank" rel="noopener noreferrer" className="btn-primary py-3 px-4 rounded-full text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1.5">
                <span>2. Google Play Test</span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
        </div>

        <div className="reveal mt-6 surface-card rounded-[24px] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center shrink-0">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" /></svg>
            </div>
            <div>
              <h3 className="text-base font-semibold">100 % Open Source auf GitHub</h3>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                Quellcode, Dokumentation und Changelog sind vollständig öffentlich unter <span className="text-[var(--text-primary)]">mixxermannipro/OpenNews</span> einsehbar.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button id="copy-repo-btn" type="button" className="btn-secondary px-4 py-2.5 rounded-full text-xs font-medium">
              Link kopieren
            </button>
            <a href={repoUrl} target="_blank" rel="noopener noreferrer" className="btn-primary px-4 py-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5">
              <span>Repository ansehen</span>
              <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

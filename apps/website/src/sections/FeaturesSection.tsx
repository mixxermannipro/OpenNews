export function FeaturesSection() {
  return (
    <section id="funktionen" className="py-24 sm:py-32 px-5 sm:px-8 scroll-mt-16">
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl reveal">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--text-muted)] mb-3">Funktionen</p>
          <h2 className="font-serif text-3xl sm:text-5xl leading-[1.08] tracking-tight">
            Ruhiges Design. <span className="italic text-[var(--text-secondary)]">Durchdachte Tiefe.</span>
          </h2>
          <p className="mt-4 text-base text-[var(--text-secondary)] leading-relaxed">
            Alles, was du für den täglichen Nachrichtenüberblick brauchst – reduziert auf das Wesentliche, schnell geladen und ohne künstliche Empörung.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-12 gap-5">
          <article className="reveal spotlight-card surface-card md:col-span-7 rounded-[28px] p-7 sm:p-9 flex flex-col justify-between">
            <div className="relative z-10">
              <div className="w-10 h-10 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center mb-6 text-[var(--text-primary)]">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6.429 9.75 2.25 12l4.179 2.25m0-4.5 5.571 3 5.571-3m-11.142 0L2.25 7.5 12 2.25l9.75 5.25-4.179 2.25m0 0L21.75 12l-4.179 2.25m0 0 4.179 2.25L12 21.75 2.25 16.5l4.179-2.25m11.142 0-5.571 3-5.571-3" /></svg>
              </div>
              <h3 className="text-xl sm:text-2xl font-semibold tracking-tight">Multi-Quellen-Überblick statt Filterblase</h3>
              <p className="mt-3 text-sm sm:text-[15px] text-[var(--text-secondary)] leading-relaxed max-w-lg">
                Wenn mehrere Redaktionen über dasselbe Ereignis berichten, führt OpenNews die Artikel intelligent zusammen. Du siehst mit einem Blick verschiedene Perspektiven, statt zehnmal dieselbe Schlagzeile.
              </p>
            </div>

            <div className="relative z-10 mt-8 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4 sm:p-5">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mb-3">
                <span>1 Thema · 4 Redaktionen gebündelt</span>
                <span>Chronologisch &amp; neutral</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                  <p className="font-medium">Deutschlandfunk</p>
                  <p className="text-[var(--text-muted)] mt-0.5 truncate">Hintergrund &amp; Einordnung</p>
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                  <p className="font-medium">ZEIT ONLINE</p>
                  <p className="text-[var(--text-muted)] mt-0.5 truncate">Analyse zur Entwicklung</p>
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                  <p className="font-medium">Handelsblatt</p>
                  <p className="text-[var(--text-muted)] mt-0.5 truncate">Wirtschaftliche Perspektive</p>
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                  <p className="font-medium">BBC News (EN)</p>
                  <p className="text-[var(--text-muted)] mt-0.5 truncate">Internationale Sichtweise</p>
                </div>
              </div>
            </div>
          </article>

          <article className="reveal reveal-delay-1 spotlight-card surface-card md:col-span-5 rounded-[28px] p-7 sm:p-9 flex flex-col justify-between">
            <div className="relative z-10">
              <div className="w-10 h-10 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center mb-6 text-[var(--text-primary)]">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9.348 14.652a3.75 3.75 0 0 1 0-5.304m5.304 0a3.75 3.75 0 0 1 0 5.304m-7.425 2.121a6.75 6.75 0 0 1 0-9.546m9.546 0a6.75 6.75 0 0 1 0 9.546M5.106 18.894c-3.808-3.807-3.808-9.98 0-13.788m13.788 0c3.808 3.807 3.808 9.98 0 13.788M12 12h.008v.008H12V12Z" /></svg>
              </div>
              <h3 className="text-xl sm:text-2xl font-semibold tracking-tight">70+ Live-Radiosender &amp; kurze Clips</h3>
              <p className="mt-3 text-sm sm:text-[15px] text-[var(--text-secondary)] leading-relaxed">
                Kuratierte Nachrichten- und Kultursender, Podcasts und kompakte Video-Clips – inklusive synchronisiertem Radio-Katalog für Android Auto.
              </p>
            </div>

            <div className="relative z-10 mt-8 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4">
              <div className="flex items-center justify-between mb-3.5">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Live-Stream bereit</p>
                  <p id="radio-active-name" className="text-sm font-semibold mt-0.5">Deutschlandfunk</p>
                </div>
                <div className="flex items-end gap-[2.5px] h-4">
                  <span className="eq-bar w-[2.5px] h-full bg-[var(--text-primary)] rounded-full"></span>
                  <span className="eq-bar w-[2.5px] h-full bg-[var(--text-primary)] rounded-full eq-d180"></span>
                  <span className="eq-bar w-[2.5px] h-full bg-[var(--text-primary)] rounded-full eq-d340"></span>
                  <span className="eq-bar w-[2.5px] h-full bg-[var(--text-primary)] rounded-full eq-d120"></span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" data-station="Deutschlandfunk" className="station-pill px-3 py-1 rounded-full text-[11px] font-medium bg-[var(--text-primary)] text-[var(--bg-page)] transition-all">DLF</button>
                <button type="button" data-station="BR24 Radio" className="station-pill px-3 py-1 rounded-full text-[11px] font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all">BR24</button>
                <button type="button" data-station="SWR3" className="station-pill px-3 py-1 rounded-full text-[11px] font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all">SWR3</button>
                <button type="button" data-station="ANTENNE BAYERN" className="station-pill px-3 py-1 rounded-full text-[11px] font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all">Antenne</button>
              </div>
            </div>
          </article>

          <article className="reveal spotlight-card surface-card md:col-span-5 rounded-[28px] p-7 sm:p-9 flex flex-col justify-between">
            <div className="relative z-10">
              <div className="w-10 h-10 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center mb-6 text-[var(--text-primary)]">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25" /></svg>
              </div>
              <h3 className="text-xl sm:text-2xl font-semibold tracking-tight">Opt-in Lesemodus mit Verlagsschutz</h3>
              <p className="mt-3 text-sm sm:text-[15px] text-[var(--text-secondary)] leading-relaxed">
                Frei zugängliche Artikel liest du auf Wunsch ablenkungsfrei im Readability-Modus. Paywalls und Verlagsrechte werden dabei konsequent respektiert.
              </p>
            </div>

            <div className="relative z-10 mt-7">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mb-2">
                <span>Klassische Webseite</span>
                <span>Ziehen zum Vergleichen</span>
                <span className="text-[var(--text-primary)] font-medium">OpenNews</span>
              </div>

              <div id="compare-slider" tabIndex={0} role="slider" aria-label="Vergleich klassische Webseite gegen OpenNews Lesemodus" aria-valuemin={10} aria-valuemax={90} aria-valuenow={52} className="compare-container h-36 rounded-2xl overflow-hidden border border-[var(--border-subtle)] bg-[#1B1D22]">
                <div className="absolute inset-0 p-3.5 bg-[#1B1D22] text-[#8E96A4] flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[9px] uppercase tracking-wider px-2 py-1 rounded bg-white/[0.06] text-[#A2AAB8]">
                    <span>Anzeige · 14 Tracker</span>
                    <span>×</span>
                  </div>
                  <div className="space-y-1.5 opacity-60">
                    <div className="h-2 w-3/4 rounded bg-white/15"></div>
                    <div className="h-2 w-full rounded bg-white/10"></div>
                  </div>
                  <div className="p-2 rounded-lg bg-white/[0.08] border border-white/[0.09] flex items-center justify-between text-[10px]">
                    <span className="truncate pr-2">Cookies &amp; Newsletter akzeptieren…</span>
                    <span className="px-2 py-0.5 rounded bg-white/15 text-white shrink-0">OK</span>
                  </div>
                </div>

                <div className="compare-after absolute inset-0 p-4 bg-[#141517] text-[#F3F4F6] flex flex-col justify-center">
                  <p className="text-[9px] uppercase tracking-[0.14em] text-[#7E8696] mb-1.5">Readability · 0 Tracker</p>
                  <p className="font-serif text-[15px] leading-snug text-white">Ruhige Typografie, klarer Zeilenabstand und voller Fokus auf den Text.</p>
                  <p className="text-[10px] text-[#8B92A0] mt-2">Direkter Link zum Verlag erhalten ↗</p>
                </div>

                <div className="compare-divider absolute top-0 bottom-0 -translate-x-1/2 w-[1.5px] bg-white/60 pointer-events-none flex items-center justify-center">
                  <div className="w-7 h-7 rounded-full bg-white text-[#141517] shadow-lg flex items-center justify-center text-[11px] font-bold">
                    ⇄
                  </div>
                </div>
              </div>
            </div>
          </article>

          <article className="reveal reveal-delay-1 spotlight-card surface-card md:col-span-7 rounded-[28px] p-7 sm:p-9 flex flex-col justify-between">
            <div className="relative z-10">
              <div className="w-10 h-10 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center mb-6 text-[var(--text-primary)]">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M10.5 21l5.25-11.25L21 21m-9-3h7.5M3 5.621a48.474 48.474 0 0 1 6-.371m0 0c1.12 0 2.233.038 3.334.114M9 5.25V3m3.334 2.364C11.176 10.658 7.69 15.08 3 17.502m9.334-12.138c.896.061 1.785.147 2.666.257m-4.589 8.495a18.023 18.023 0 0 1-3.827-5.802" /></svg>
              </div>
              <h3 className="text-xl sm:text-2xl font-semibold tracking-tight">Sechs Sprachen &amp; Android Homescreen-Widget</h3>
              <p className="mt-3 text-sm sm:text-[15px] text-[var(--text-secondary)] leading-relaxed max-w-lg">
                Kombiniere deutschsprachige und internationale Leitmedien parallel in einer Oberfläche – und behalte die wichtigsten Schlagzeilen direkt auf deinem Android-Homescreen im Blick.
              </p>
            </div>

            <div className="relative z-10 mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div className="flex flex-wrap gap-2">
                <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">Deutsch</span>
                <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">English</span>
                <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">Français</span>
                <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">Español</span>
                <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">Italiano</span>
                <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">Nederlands</span>
              </div>

              <div className="rounded-2xl bg-[#16181C] text-white border border-white/[0.08] p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-[4px] overflow-hidden inline-block shrink-0">
                      <img src="/icon-512.png" alt="" className="w-full h-full object-cover" />
                    </span>
                    <span className="text-[11px] font-medium text-white/90">OpenNews Widget</span>
                  </div>
                  <span className="text-[10px] text-[#7E8696]">Heute</span>
                </div>
                <div className="space-y-2 text-[11px]">
                  <p className="leading-snug text-white/95 truncate">Offene Datennetze erfassen Stadtklima</p>
                  <p className="leading-snug text-[#949CA9] truncate">EU setzt auf offene Digital-Standards</p>
                </div>
              </div>
            </div>
          </article>
        </div>

        <div className="reveal mt-6 surface-card rounded-[28px] p-7 sm:p-9">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--text-muted)] mb-2">Interaktiv ausprobieren</p>
              <h3 className="text-xl sm:text-2xl font-semibold tracking-tight">Stell dir deinen Mix zusammen</h3>
              <p className="mt-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
                Tippe Quellen an oder ab und erlebe, wie OpenNews deinen persönlichen Feed sofort neu gewichtet – ganz ohne Algorithmus.
              </p>

              <div id="source-mix-pills" className="mt-5 flex flex-wrap gap-2">
                <button type="button" data-source="dlf" aria-pressed="true" className="mix-pill px-3.5 py-1.5 rounded-full text-xs font-medium bg-[var(--text-primary)] text-[var(--bg-page)] transition-all">Deutschlandfunk</button>
                <button type="button" data-source="zeit" aria-pressed="true" className="mix-pill px-3.5 py-1.5 rounded-full text-xs font-medium bg-[var(--text-primary)] text-[var(--bg-page)] transition-all">ZEIT ONLINE</button>
                <button type="button" data-source="heise" aria-pressed="true" className="mix-pill px-3.5 py-1.5 rounded-full text-xs font-medium bg-[var(--text-primary)] text-[var(--bg-page)] transition-all">heise online</button>
                <button type="button" data-source="br24" aria-pressed="false" className="mix-pill px-3.5 py-1.5 rounded-full text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all">BR24</button>
                <button type="button" data-source="bbc" aria-pressed="false" className="mix-pill px-3.5 py-1.5 rounded-full text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all">BBC News (EN)</button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                <span>Dein Live-Überblick</span>
                <span id="mix-count-label">3 Quellen aktiv</span>
              </div>
              <div id="source-mix-feed" className="divide-y divide-[var(--border-subtle)] min-h-[168px]"></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

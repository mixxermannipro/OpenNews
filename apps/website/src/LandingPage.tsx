export function LandingPage() {
  return (
    <>
        <header className="fixed top-0 inset-x-0 z-50 header-glass">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
            
            <a href="#top" className="flex items-center gap-2.5 group focus:outline-none">
              <span className="relative w-8 h-8 shrink-0 rounded-[9px] overflow-hidden transition-transform duration-500 ease-spring group-hover:scale-105">
                
                <span className="hidden dark:block w-full h-full">
                  <img src="/icon-512.png" alt="OpenNews Logo" className="w-full h-full object-cover" />
                </span>
                
                <span className="block dark:hidden w-full h-full">
                  <img src="/favicon.svg" alt="OpenNews Logo" className="w-full h-full object-cover" />
                </span>
              </span>
              <span className="font-semibold text-[15px] tracking-tight">OpenNews</span>
            </a>

            
            <nav aria-label="Hauptnavigation" className="hidden md:flex items-center gap-7 text-[13px] font-medium text-[var(--text-secondary)]">
              <a href="#funktionen" className="hover:text-[var(--text-primary)] transition-colors">Funktionen</a>
              <a href="#datenschutz" className="hover:text-[var(--text-primary)] transition-colors">Datenschutz</a>
              <a href="#installieren" className="hover:text-[var(--text-primary)] transition-colors">Installieren</a>
              <a href="#faq" className="hover:text-[var(--text-primary)] transition-colors">FAQ</a>
            </nav>

            
            <div className="flex items-center gap-2">
              
              <a href="https://github.com/mixxermannipro/OpenNews" target="_blank" rel="noopener noreferrer" aria-label="OpenNews auf GitHub" title="OpenNews auf GitHub" className="w-9 h-9 rounded-full inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors">
                <svg className="w-[18px] h-[18px]" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/></svg>
              </a>

              
              <button id="theme-toggle" type="button" aria-label="Darstellung wechseln" title="Hell / Dunkel wechseln" className="w-9 h-9 rounded-full inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors">
                
                <svg className="w-[18px] h-[18px] hidden dark:block" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path strokeLinecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>
                
                <svg className="w-[18px] h-[18px] block dark:hidden" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
              </button>

              
              <a href="https://opennews-app.pages.dev/app/" className="btn-primary btn-magnetic h-9 px-4 rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap">
                <span>Web-App</span>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6"/></svg>
              </a>

              
              <button id="mobile-menu-btn" type="button" aria-label="Menü öffnen" aria-expanded="false" className="md:hidden w-9 h-9 rounded-full inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path strokeLinecap="round" d="M4 7h16M4 17h16"/></svg>
              </button>
            </div>
          </div>

          
          <div id="mobile-menu" className="hidden md:hidden border-t border-[var(--border-subtle)] bg-[var(--bg-page)]/95 backdrop-blur-xl px-5 py-4 space-y-2">
            <a href="#funktionen" className="mobile-nav-link block py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Funktionen</a>
            <a href="#datenschutz" className="mobile-nav-link block py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Datenschutz</a>
            <a href="#installieren" className="mobile-nav-link block py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Installieren</a>
            <a href="#faq" className="mobile-nav-link block py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">FAQ</a>
            <a href="https://github.com/mixxermannipro/OpenNews" target="_blank" rel="noopener noreferrer" className="mobile-nav-link block py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">GitHub Repository ↗</a>
          </div>
        </header>

        <main id="top">
          
          <section className="relative hero-glow pt-32 sm:pt-40 lg:pt-44 pb-20 sm:pb-28 px-5 sm:px-8 overflow-hidden">
            
            <div className="ambient-orb" aria-hidden="true"></div>

            <div className="relative z-10 max-w-6xl mx-auto">
              
              <div className="max-w-3xl mx-auto text-center">
                <p className="reveal text-xs font-medium tracking-[0.16em] uppercase text-[var(--text-muted)] mb-6">
                  Open Source · Web-App &amp; Android
                </p>

                <h1 className="font-serif text-[2.75rem] sm:text-6xl lg:text-[4.75rem] leading-[1.03] tracking-[-0.026em] font-normal">
                  <span className="hero-line"><span className="hero-line-inner hero-line-1">Deine Nachrichten.</span></span>
                  <span className="hero-line"><span className="hero-line-inner hero-line-2">Deine Quellen.</span></span>
                  <span className="hero-line"><span className="hero-line-inner hero-line-3 italic text-[var(--text-secondary)]">Dein Überblick.</span></span>
                </h1>

                <p className="reveal reveal-delay-2 mt-6 sm:mt-8 text-base sm:text-lg text-[var(--text-secondary)] max-w-xl mx-auto leading-relaxed">
                  Wähle selbst, von wem du Nachrichten liest. OpenNews bündelt seriöse Quellen in sechs Sprachen, vereint Artikel, Live-Radio und Clips – ohne Tracking und direkt im Browser oder auf Android.
                </p>

                
                <div className="reveal reveal-delay-3 mt-9 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <a href="https://opennews-app.pages.dev/app/" className="btn-primary btn-magnetic w-full sm:w-auto px-7 py-3.5 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2">
                    <span>Web-App öffnen</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6"/></svg>
                  </a>

                  <a href="#installieren" className="btn-secondary btn-magnetic w-full sm:w-auto px-6 py-3.5 rounded-full text-sm font-medium inline-flex items-center justify-center gap-2">
                    <span>Android-App (Alpha)</span>
                  </a>

                  <a href="https://github.com/mixxermannipro/OpenNews" target="_blank" rel="noopener noreferrer" className="px-4 py-3 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors inline-flex items-center gap-1.5">
                    <span>GitHub</span>
                    <span className="text-xs opacity-70" aria-hidden="true">↗</span>
                  </a>
                </div>
              </div>

              
              <div id="vorschau" className="reveal reveal-delay-2 mt-16 sm:mt-24 scroll-mt-24 stage-perspective">
                
                <div className="flex flex-wrap items-center justify-center gap-3 mb-7">
                  <div role="tablist" aria-label="App-Ansichten" className="relative inline-flex items-center p-1 rounded-full bg-black/[0.045] dark:bg-white/[0.05] border border-[var(--border-subtle)]">
                    <div id="showcase-pill" className="seg-indicator absolute top-1 bottom-1 left-1 rounded-full bg-white dark:bg-[#2B2F39] shadow-sm pointer-events-none"></div>
                    <button type="button" role="tab" aria-selected="true" data-tab="heute" className="showcase-tab relative z-10 px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-medium text-[var(--text-primary)] transition-colors">Heute</button>
                    <button type="button" role="tab" aria-selected="false" data-tab="entdecken" className="showcase-tab relative z-10 px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-medium text-[var(--text-secondary)] transition-colors">Entdecken</button>
                    <button type="button" role="tab" aria-selected="false" data-tab="medien" className="showcase-tab relative z-10 px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-medium text-[var(--text-secondary)] transition-colors">Video &amp; Audio</button>
                  </div>

                  
                  <div role="group" aria-label="Geräteansicht" className="inline-flex items-center p-1 rounded-full bg-black/[0.045] dark:bg-white/[0.05] border border-[var(--border-subtle)]">
                    <button type="button" data-device="desktop" aria-pressed="true" title="Desktop Web-App" className="device-btn px-3 py-1.5 rounded-full text-xs font-medium bg-white dark:bg-[#2B2F39] text-[var(--text-primary)] shadow-sm inline-flex items-center gap-1.5 transition-all">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg>
                      <span className="hidden sm:inline">Desktop</span>
                    </button>
                    <button type="button" data-device="mobile" aria-pressed="false" title="Smartphone App" className="device-btn px-3 py-1.5 rounded-full text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-all">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/></svg>
                      <span className="hidden sm:inline">Mobil</span>
                    </button>
                  </div>
                </div>

                
                <div id="stage-window" className="stage-window device-view rounded-[26px] sm:rounded-[32px] border border-white/[0.09] bg-[#141517] text-[#F3F4F6] shadow-[0_38px_90px_-32px_rgba(0,0,0,0.75)] overflow-hidden">
                  
                  <div className="px-5 sm:px-7 h-12 border-b border-white/[0.06] bg-[#17191D] flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2.5">
                      <span className="w-5 h-5 rounded-[5px] overflow-hidden inline-block shrink-0">
                        <img src="/icon-512.png" alt="" className="w-full h-full object-cover" />
                      </span>
                      <span className="text-xs font-semibold tracking-tight text-white">OpenNews</span>
                    </div>

                    
                    <div className="hidden sm:flex items-center gap-6 text-xs text-[#8D95A5]">
                      <button type="button" data-sync-tab="heute" className="app-nav-link h-12 border-b-2 border-white text-white font-medium transition-colors">Heute</button>
                      <button type="button" data-sync-tab="entdecken" className="app-nav-link h-12 border-b-2 border-transparent hover:text-white transition-colors">Entdecken</button>
                      <button type="button" data-sync-tab="medien" className="app-nav-link h-12 border-b-2 border-transparent hover:text-white transition-colors">Video &amp; Audio</button>
                    </div>

                    <a href="https://opennews-app.pages.dev/app/" className="text-[11px] font-medium text-[#A1A9B8] hover:text-white transition-colors inline-flex items-center gap-1">
                      <span>Live öffnen</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  </div>

                  
                  <div id="panel-heute" className="showcase-panel active p-5 sm:p-8">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/[0.06]">
                      <div>
                        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">Startseite</h2>
                        <p id="app-date-label" className="text-xs text-[#838B9A] mt-0.5">Tagesagenda aus deinen gewählten Quellen</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <div className="inline-flex p-0.5 rounded-full bg-[#20232B] text-[11px] font-medium">
                          <button type="button" data-feed-mode="heute" className="feed-mode-btn px-3 py-1.5 rounded-full bg-[#323744] text-white transition-colors">Heute</button>
                          <button type="button" data-feed-mode="fuer-dich" className="feed-mode-btn px-3 py-1.5 rounded-full text-[#8E96A4] hover:text-white transition-colors">Für dich</button>
                          <button type="button" data-feed-mode="neueste" className="feed-mode-btn px-3 py-1.5 rounded-full text-[#8E96A4] hover:text-white transition-colors">Neueste</button>
                        </div>

                        <button id="briefing-btn" type="button" className="eq-paused px-3 py-1.5 rounded-full border border-white/[0.09] hover:border-white/[0.2] text-[11px] font-medium text-[#D1D6E0] inline-flex items-center gap-2 transition-colors">
                          <span className="flex items-end gap-[2px] h-2.5">
                            <span className="eq-bar w-[2px] h-full bg-white rounded-full"></span>
                            <span className="eq-bar w-[2px] h-full bg-white rounded-full eq-d160"></span>
                            <span className="eq-bar w-[2px] h-full bg-white rounded-full eq-d320"></span>
                          </span>
                          <span id="briefing-label">Tagesüberblick</span>
                        </button>
                      </div>
                    </div>

                    
                    <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                      
                      <div className="lg:col-span-7 rounded-2xl bg-[#1A1C21] border border-white/[0.06] overflow-hidden flex flex-col justify-between">
                        <div className="relative h-44 sm:h-52 bg-gradient-to-br from-[#1B2B39] via-[#1C3B47] to-[#161E26] p-5 flex flex-col justify-between">
                          <svg className="absolute inset-0 w-full h-full opacity-75" viewBox="0 0 600 220" preserveAspectRatio="none" aria-hidden="true">
                            <circle cx="485" cy="56" r="24" fill="#F6DF9A" opacity="0.9"/>
                            <path d="M0 148 Q 150 96 300 134 T 600 118" fill="none" stroke="rgba(165,220,235,0.45)" strokeWidth="1.4"/>
                            <path d="M0 165 Q 150 115 300 152 T 600 138" fill="none" stroke="rgba(165,220,235,0.3)" strokeWidth="1.2"/>
                            <path d="M0 182 Q 150 134 300 170 T 600 156" fill="none" stroke="rgba(165,220,235,0.2)" strokeWidth="1"/>
                          </svg>
                          <span className="relative z-10 text-[11px] font-medium text-coral-400">Eilmeldung · Europa</span>
                          <span className="relative z-10 self-end text-[11px] text-white/70 bg-black/35 backdrop-blur-md px-2.5 py-1 rounded-full">6 Quellen vergleichen</span>
                        </div>

                        <div className="p-5 sm:p-6">
                          <h3 id="lead-title" className="text-lg sm:text-xl font-bold leading-snug text-white">
                            Wie offene Datennetze und regionale Sensoren das Stadtklima in Echtzeit abbilden
                          </h3>
                          <p id="lead-excerpt" className="mt-2.5 text-xs sm:text-[13px] text-[#949CA9] leading-relaxed">
                            Kommunale Messstationen erfassen präzise Temperaturunterschiede zwischen Parkanlagen, Innenhöfen und Straßenräumen – frei zugänglich für Forschung und Bürger.
                          </p>

                          <div className="mt-4 pt-4 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-[#838B9A]">
                            <span>ZEIT ONLINE · vor 22 Min. · 3 Min.</span>
                            <button id="toggle-sources-btn" type="button" className="text-white/85 hover:text-white font-medium inline-flex items-center gap-1 transition-colors">
                              <span>Alle 6 Quellen</span>
                              <svg id="sources-chevron" className="w-3.5 h-3.5 transition-transform duration-300" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6"/></svg>
                            </button>
                          </div>

                          
                          <div id="sources-drawer" className="hidden mt-3 pt-3 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                            <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.05]">
                              <p className="text-white font-medium">Deutschlandfunk</p>
                              <p className="text-[#88909E] mt-0.5 truncate">Hintergrund: Offene Messnetze in Städten</p>
                            </div>
                            <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.05]">
                              <p className="text-white font-medium">Süddeutsche Zeitung</p>
                              <p className="text-[#88909E] mt-0.5 truncate">Datenanalyse zur Hitzeentwicklung</p>
                            </div>
                            <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.05]">
                              <p className="text-white font-medium">heise online</p>
                              <p className="text-[#88909E] mt-0.5 truncate">Open-Hardware-Sensoren im Praxistest</p>
                            </div>
                            <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.05]">
                              <p className="text-white font-medium">BR24</p>
                              <p className="text-[#88909E] mt-0.5 truncate">Kommunen teilen Klimadaten live</p>
                            </div>
                          </div>
                        </div>
                      </div>

                      
                      <div className="lg:col-span-5 rounded-2xl bg-[#1A1C21] border border-white/[0.06] p-5 flex flex-col justify-between">
                        <div className="flex items-center justify-between text-[10px] font-semibold tracking-[0.14em] uppercase text-[#7E8696] pb-3 border-b border-white/[0.06]">
                          <span>Schlagzeilen</span>
                          <span>02 – 05</span>
                        </div>

                        <div className="divide-y divide-white/[0.06] flex-1">
                          <div className="py-3.5 flex gap-3.5 items-start">
                            <span className="text-xs font-mono text-[#646C7A] pt-0.5">02</span>
                            <div>
                              <p className="text-[11px] text-coral-400">Politik · +4 Quellen</p>
                              <p className="text-[13px] font-medium text-white leading-snug mt-0.5">Europäische Digitalstrategie setzt verstärkt auf offene Standards</p>
                              <p className="text-[11px] text-[#7E8696] mt-1">Deutschlandfunk · vor 14 Min.</p>
                            </div>
                          </div>

                          <div className="py-3.5 flex gap-3.5 items-start">
                            <span className="text-xs font-mono text-[#646C7A] pt-0.5">03</span>
                            <div>
                              <p className="text-[11px] text-[#8E96A4]">Wissenschaft · +2 Quellen</p>
                              <p className="text-[13px] font-medium text-white leading-snug mt-0.5">Neues Weltraumteleskop liefert schärfste Infrarot-Aufnahmen</p>
                              <p className="text-[11px] text-[#7E8696] mt-1">FAZ.NET · vor 32 Min.</p>
                            </div>
                          </div>

                          <div className="py-3.5 flex gap-3.5 items-start">
                            <span className="text-xs font-mono text-[#646C7A] pt-0.5">04</span>
                            <div>
                              <p className="text-[11px] text-[#8E96A4]">Wirtschaft · +3 Quellen</p>
                              <p className="text-[13px] font-medium text-white leading-snug mt-0.5">Energiepreise im Quartalsvergleich: Industrie meldet Entlastung</p>
                              <p className="text-[11px] text-[#7E8696] mt-1">Handelsblatt · vor 41 Min.</p>
                            </div>
                          </div>

                          <div className="py-3.5 flex gap-3.5 items-start">
                            <span className="text-xs font-mono text-[#646C7A] pt-0.5">05</span>
                            <div>
                              <p className="text-[11px] text-[#8E96A4]">Kultur · +2 Quellen</p>
                              <p className="text-[13px] font-medium text-white leading-snug mt-0.5">Architektur-Rückblick: Wie Museen weltweit wieder ruhiger bauen</p>
                              <p className="text-[11px] text-[#7E8696] mt-1">ZDFheute · vor 55 Min.</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  
                  <div id="panel-entdecken" className="showcase-panel p-5 sm:p-8">
                    <div className="pb-6 border-b border-white/[0.06]">
                      <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">Entdecken</h2>
                      <p className="text-xs text-[#838B9A] mt-0.5">Themencluster, beliebte Sender und mehrsprachige Quellen</p>
                      <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
                        <span className="px-3 py-1 rounded-full bg-white text-[#141517] font-medium">Alle</span>
                        <span className="px-3 py-1 rounded-full bg-white/[0.06] text-[#C8CFDC]">Politik</span>
                        <span className="px-3 py-1 rounded-full bg-white/[0.06] text-[#C8CFDC]">Technologie</span>
                        <span className="px-3 py-1 rounded-full bg-white/[0.06] text-[#C8CFDC]">Wirtschaft</span>
                        <span className="px-3 py-1 rounded-full bg-white/[0.06] text-[#C8CFDC]">Wissenschaft</span>
                        <span className="px-3 py-1 rounded-full bg-white/[0.06] text-[#C8CFDC]">Europa</span>
                      </div>
                    </div>

                    <div className="mt-6">
                      <p className="text-xs font-medium text-[#A2AAB8] mb-3.5">Gerade viel besprochen</p>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="p-4 rounded-2xl bg-[#1A1C21] border border-white/[0.06]">
                          <div className="flex justify-between text-[11px] text-[#838B9A]">
                            <span>Europa</span><span>8 Quellen</span>
                          </div>
                          <p className="mt-2 text-sm font-semibold text-white leading-snug">Digitale Souveränität: Offene Standards für Verwaltung und Medien</p>
                          <p className="mt-3 text-[11px] text-[#7E8696]">DLF · ZEIT · SPIEGEL · ZDF</p>
                        </div>

                        <div className="p-4 rounded-2xl bg-[#1A1C21] border border-white/[0.06]">
                          <div className="flex justify-between text-[11px] text-[#838B9A]">
                            <span>Technologie</span><span>6 Quellen</span>
                          </div>
                          <p className="mt-2 text-sm font-semibold text-white leading-snug">Energieeffiziente KI-Modelle direkt auf Smartphones im Test</p>
                          <p className="mt-3 text-[11px] text-[#7E8696]">heise · FAZ · BBC News</p>
                        </div>

                        <div className="p-4 rounded-2xl bg-[#1A1C21] border border-white/[0.06]">
                          <div className="flex justify-between text-[11px] text-[#838B9A]">
                            <span>Wissenschaft</span><span>5 Quellen</span>
                          </div>
                          <p className="mt-2 text-sm font-semibold text-white leading-snug">Sternschnuppen-Maximum: Wo die Nachtsicht am besten ist</p>
                          <p className="mt-3 text-[11px] text-[#7E8696]">BR24 · tagesschau · SZ</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  
                  <div id="panel-medien" className="showcase-panel p-5 sm:p-8">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/[0.06]">
                      <div>
                        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">Video &amp; Audio</h2>
                        <p className="text-xs text-[#838B9A] mt-0.5">Nachrichten in Bild und Ton – Clips, Podcasts und 70+ Live-Sender</p>
                      </div>
                      <div className="inline-flex p-0.5 rounded-full bg-[#20232B] text-[11px] text-[#98A0AE]">
                        <span className="px-3 py-1 rounded-full bg-[#323744] text-white font-medium">Alle</span>
                        <span className="px-3 py-1">Video</span>
                        <span className="px-3 py-1">Radio</span>
                        <span className="px-3 py-1">Clips</span>
                      </div>
                    </div>

                    <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                      <div className="relative h-48 rounded-2xl overflow-hidden bg-gradient-to-b from-[#233245] to-[#16181D] border border-white/[0.07] p-4 flex flex-col justify-between">
                        <span className="text-[10px] font-medium text-white/75">ARD · 1:40</span>
                        <p className="text-xs font-medium text-white leading-snug">tagesschau in 100 Sekunden: Der kompakte Überblick</p>
                      </div>
                      <div className="relative h-48 rounded-2xl overflow-hidden bg-gradient-to-b from-[#1E3638] to-[#16181D] border border-white/[0.07] p-4 flex flex-col justify-between">
                        <span className="text-[10px] font-medium text-white/75">ZDFheute · 2:15</span>
                        <p className="text-xs font-medium text-white leading-snug">Hintergrundbericht: Europa im Wandel</p>
                      </div>
                      <div className="relative h-48 rounded-2xl overflow-hidden bg-gradient-to-b from-[#2D273B] to-[#16181D] border border-white/[0.07] p-4 flex flex-col justify-between">
                        <span className="text-[10px] font-medium text-white/75">BR24 · 1:12</span>
                        <p className="text-xs font-medium text-white leading-snug">Bis zu 150 Sternschnuppen pro Stunde am Nachthimmel</p>
                      </div>
                      <div className="relative h-48 rounded-2xl overflow-hidden bg-gradient-to-b from-[#2E2226] to-[#16181D] border border-white/[0.07] p-4 flex flex-col justify-between">
                        <span className="text-[10px] font-medium text-coral-400">Live-Radio · DLF</span>
                        <p className="text-xs font-medium text-white leading-snug">Deutschlandfunk Live-Stream &amp; Android Auto Sync</p>
                      </div>
                    </div>
                  </div>
                </div>

                
                <div id="stage-mobile" className="device-view hidden justify-center py-2">
                  <div className="w-full max-w-[330px] rounded-[46px] p-[10px] bg-gradient-to-b from-[#33363E] via-[#212328] to-[#191B1F] shadow-[0_42px_90px_-24px_rgba(0,0,0,0.8)] border border-white/[0.1]">
                    <div className="rounded-[37px] bg-[#141517] text-[#F3F4F6] overflow-hidden border border-white/[0.06]">
                      
                      <div className="px-6 pt-3.5 pb-2 flex items-center justify-between text-[10px] font-medium text-[#A2AAB8]">
                        <span>9:41</span>
                        <div className="w-16 h-4 rounded-full bg-black/80"></div>
                        <div className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2 rounded-[2px] bg-white/75 inline-block"></span>
                        </div>
                      </div>

                      
                      <div className="px-5 pt-2 pb-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <p id="mobile-view-heading" className="text-xl font-bold tracking-tight text-white">Startseite</p>
                            <p className="text-[10px] text-[#838B9A] mt-0.5">Die Tagesagenda aus deinen Quellen</p>
                          </div>
                          <span className="w-7 h-7 rounded-[7px] overflow-hidden shrink-0">
                            <img src="/icon-512.png" alt="" className="w-full h-full object-cover" />
                          </span>
                        </div>

                        
                        <div className="mt-3.5 grid grid-cols-3 p-0.5 rounded-full bg-[#20232B] text-[10px] font-medium text-center">
                          <span className="py-1.5 rounded-full bg-[#323744] text-white">Heute</span>
                          <span className="py-1.5 text-[#88909E]">Für dich</span>
                          <span className="py-1.5 text-[#88909E]">Neueste</span>
                        </div>

                        
                        <div className="mt-4 rounded-2xl bg-[#1B1D23] border border-white/[0.06] overflow-hidden">
                          <div className="relative h-32 bg-gradient-to-br from-[#1A2936] via-[#1C3843] to-[#161E26] p-3 flex items-end">
                            <svg className="absolute inset-0 w-full h-full opacity-70" viewBox="0 0 320 140" preserveAspectRatio="none" aria-hidden="true">
                              <circle cx="252" cy="36" r="18" fill="#F6DF9A" opacity="0.92"/>
                              <path d="M0 95 Q 80 65 160 88 T 320 78" fill="none" stroke="rgba(165,220,235,0.45)" strokeWidth="1.2"/>
                              <path d="M0 108 Q 80 78 160 100 T 320 90" fill="none" stroke="rgba(165,220,235,0.3)" strokeWidth="1"/>
                              <path d="M0 120 Q 80 90 160 112 T 320 104" fill="none" stroke="rgba(165,220,235,0.2)" strokeWidth="1"/>
                            </svg>
                            <span id="mobile-card-tag" className="relative z-10 text-[10px] font-medium text-white/85">Wissenschaft · 6 Quellen</span>
                          </div>
                          <div className="p-3.5">
                            <p id="mobile-card-title" className="text-[13px] font-semibold leading-snug text-white">
                              Wie Messstationen das Stadtklima sichtbar machen
                            </p>
                            <p id="mobile-card-desc" className="mt-1.5 text-[11px] text-[#9098A6] leading-relaxed">
                              Kleine Messstationen zeichnen auf, wie sich die Temperatur zwischen Park, Straßenraum und Innenhof unterscheidet.
                            </p>
                          </div>
                        </div>

                        
                        <div className="mt-3 p-3 rounded-2xl bg-[#1A1C21] border border-white/[0.05] flex items-center justify-between gap-3">
                          <div>
                            <p className="text-[10px] text-[#838B9A]">Deutschlandfunk · Live</p>
                            <p className="text-[11px] font-medium text-white mt-0.5">Tagesüberblick &amp; Live-Radio bereit</p>
                          </div>
                          <div className="flex items-end gap-[2px] h-3">
                            <span className="eq-bar w-[2px] h-full bg-white/80 rounded-full"></span>
                            <span className="eq-bar w-[2px] h-full bg-white/80 rounded-full eq-d170"></span>
                            <span className="eq-bar w-[2px] h-full bg-white/80 rounded-full eq-d320"></span>
                          </div>
                        </div>
                      </div>

                      
                      <div className="mx-3 mb-3 px-4 py-2.5 rounded-full bg-[#1F2229]/95 border border-white/[0.08] flex items-center justify-between text-[10px] text-[#8B92A0]">
                        <button type="button" data-sync-tab="heute" className="mobile-tab-btn text-white font-semibold">Heute</button>
                        <button type="button" data-sync-tab="entdecken" className="mobile-tab-btn hover:text-white transition-colors">Entdecken</button>
                        <button type="button" data-sync-tab="medien" className="mobile-tab-btn hover:text-white transition-colors">Medien</button>
                        <span className="opacity-50">Profil</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          
          <section aria-label="Unterstützte Nachrichtenquellen" className="py-7 border-y border-[var(--border-subtle)] overflow-hidden">
            <div className="marquee-wrap relative">
              <div className="marquee-track items-center gap-10 text-sm sm:text-[15px] font-serif italic text-[var(--text-muted)]">
                <span>Deutschlandfunk</span><span className="opacity-35">·</span>
                <span>tagesschau</span><span className="opacity-35">·</span>
                <span>ZEIT ONLINE</span><span className="opacity-35">·</span>
                <span>DER SPIEGEL</span><span className="opacity-35">·</span>
                <span>ZDFheute</span><span className="opacity-35">·</span>
                <span>FAZ.NET</span><span className="opacity-35">·</span>
                <span>Süddeutsche Zeitung</span><span className="opacity-35">·</span>
                <span>Handelsblatt</span><span className="opacity-35">·</span>
                <span>BR24</span><span className="opacity-35">·</span>
                <span>heise online</span><span className="opacity-35">·</span>
                <span>BBC News</span><span className="opacity-35">·</span>
                <span>Reuters</span><span className="opacity-35">·</span>
                <span>Le Monde</span><span className="opacity-35">·</span>
                <span>El País</span><span className="opacity-35">·</span>
                
                <span>Deutschlandfunk</span><span className="opacity-35">·</span>
                <span>tagesschau</span><span className="opacity-35">·</span>
                <span>ZEIT ONLINE</span><span className="opacity-35">·</span>
                <span>DER SPIEGEL</span><span className="opacity-35">·</span>
                <span>ZDFheute</span><span className="opacity-35">·</span>
                <span>FAZ.NET</span><span className="opacity-35">·</span>
                <span>Süddeutsche Zeitung</span><span className="opacity-35">·</span>
                <span>Handelsblatt</span><span className="opacity-35">·</span>
                <span>BR24</span><span className="opacity-35">·</span>
                <span>heise online</span><span className="opacity-35">·</span>
                <span>BBC News</span><span className="opacity-35">·</span>
                <span>Reuters</span><span className="opacity-35">·</span>
                <span>Le Monde</span><span className="opacity-35">·</span>
                <span>El País</span><span className="opacity-35">·</span>
              </div>
            </div>
          </section>

          
          <section aria-label="OpenNews in Zahlen" className="py-16 sm:py-20 px-5 sm:px-8 border-b border-[var(--border-subtle)]">
            <div className="max-w-6xl mx-auto grid grid-cols-2 lg:grid-cols-4 gap-y-10 gap-x-6 text-center reveal">
              <div>
                <p className="font-serif text-4xl sm:text-5xl tracking-tight"><span className="metric-count" data-target="6">6</span></p>
                <p className="mt-2 text-xs sm:text-[13px] text-[var(--text-secondary)]">Sprachen parallel kombinierbar</p>
              </div>
              <div>
                <p className="font-serif text-4xl sm:text-5xl tracking-tight"><span className="metric-count" data-target="70">70</span>+</p>
                <p className="mt-2 text-xs sm:text-[13px] text-[var(--text-secondary)]">Kuratierte Live-Radiosender</p>
              </div>
              <div>
                <p className="font-serif text-4xl sm:text-5xl tracking-tight"><span className="metric-count" data-target="0">0</span></p>
                <p className="mt-2 text-xs sm:text-[13px] text-[var(--text-secondary)]">Tracker, Werbenetzwerke &amp; Logins</p>
              </div>
              <div>
                <p className="font-serif text-4xl sm:text-5xl tracking-tight"><span className="metric-count" data-target="100">100</span>%</p>
                <p className="mt-2 text-xs sm:text-[13px] text-[var(--text-secondary)]">Open Source auf GitHub</p>
              </div>
            </div>
          </section>

          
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
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6.429 9.75 2.25 12l4.179 2.25m0-4.5 5.571 3 5.571-3m-11.142 0L2.25 7.5 12 2.25l9.75 5.25-4.179 2.25m0 0L21.75 12l-4.179 2.25m0 0 4.179 2.25L12 21.75 2.25 16.5l4.179-2.25m11.142 0-5.571 3-5.571-3"/></svg>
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
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9.348 14.652a3.75 3.75 0 0 1 0-5.304m5.304 0a3.75 3.75 0 0 1 0 5.304m-7.425 2.121a6.75 6.75 0 0 1 0-9.546m9.546 0a6.75 6.75 0 0 1 0 9.546M5.106 18.894c-3.808-3.807-3.808-9.98 0-13.788m13.788 0c3.808 3.807 3.808 9.98 0 13.788M12 12h.008v.008H12V12Z"/></svg>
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
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25"/></svg>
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
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M10.5 21l5.25-11.25L21 21m-9-3h7.5M3 5.621a48.474 48.474 0 0 1 6-.371m0 0c1.12 0 2.233.038 3.334.114M9 5.25V3m3.334 2.364C11.176 10.658 7.69 15.08 3 17.502m9.334-12.138c.896.061 1.785.147 2.666.257m-4.589 8.495a18.023 18.023 0 0 1-3.827-5.802"/></svg>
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
                    <div id="source-mix-feed" className="divide-y divide-[var(--border-subtle)] min-h-[168px]">
                      
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          
          <section id="datenschutz" className="py-24 sm:py-32 px-5 sm:px-8 border-t border-[var(--border-subtle)] scroll-mt-16">
            <div className="max-w-6xl mx-auto">
              <div className="max-w-2xl reveal">
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--text-muted)] mb-3">Datenschutz &amp; Prinzipien</p>
                <h2 className="font-serif text-3xl sm:text-5xl leading-[1.08] tracking-tight">
                  Deine Lesegewohnheiten <span className="italic text-[var(--text-secondary)]">gehören dir.</span>
                </h2>
              </div>

              
              <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-10 border-t border-[var(--border-subtle)] pt-10 reveal">
                <div>
                  <h3 className="text-base font-semibold">Lokal auf deinem Gerät</h3>
                  <p className="mt-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
                    Quellenauswahl, gespeicherte Artikel und persönliche Einstellungen werden ausschließlich lokal gespeichert – keine zentrale Profilbildung.
                  </p>
                </div>
                <div>
                  <h3 className="text-base font-semibold">Kein Konto, kein Tracking</h3>
                  <p className="mt-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
                    OpenNews startet sofort ohne Registrierung. Keine Werbenetzwerke, keine Analytics-Skripte und keine versteckten Weiterleitungen.
                  </p>
                </div>
                <div>
                  <h3 className="text-base font-semibold">Transparenter Quellcode</h3>
                  <p className="mt-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
                    Jede Zeile Code, die Ranking-Logik und der Umgang mit Feeds sind im öffentlichen GitHub-Repository vollständig nachvollziehbar.
                  </p>
                </div>
              </div>

              
              <div className="mt-16 reveal overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-strong)] text-xs uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="py-4 pr-6 font-medium">Kriterium</th>
                      <th className="py-4 px-4 font-semibold text-[var(--text-primary)]">OpenNews</th>
                      <th className="py-4 px-4 font-medium">Klassische News-Apps</th>
                      <th className="py-4 pl-4 font-medium">Social Media</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
                    <tr>
                      <td className="py-4 pr-6 font-medium text-[var(--text-primary)]">Quellenkontrolle</td>
                      <td className="py-4 px-4 text-[var(--text-primary)] font-medium">100 % selbst gewählt</td>
                      <td className="py-4 px-4">Eingeschränkt</td>
                      <td className="py-4 pl-4">Algorithmus-gesteuert</td>
                    </tr>
                    <tr>
                      <td className="py-4 pr-6 font-medium text-[var(--text-primary)]">Tracking &amp; Konto-Zwang</td>
                      <td className="py-4 px-4 text-[var(--text-primary)] font-medium">Keines</td>
                      <td className="py-4 px-4">Werbe- &amp; Nutzungsprofile</td>
                      <td className="py-4 pl-4">Umfangreiches Tracking</td>
                    </tr>
                    <tr>
                      <td className="py-4 pr-6 font-medium text-[var(--text-primary)]">Multi-Quellen-Vergleich</td>
                      <td className="py-4 px-4 text-[var(--text-primary)] font-medium">Integriert (6 Sprachen)</td>
                      <td className="py-4 px-4">Teilweise</td>
                      <td className="py-4 pl-4">Nein (Filterblasen)</td>
                    </tr>
                    <tr>
                      <td className="py-4 pr-6 font-medium text-[var(--text-primary)]">Artikel, Radio &amp; Clips</td>
                      <td className="py-4 px-4 text-[var(--text-primary)] font-medium">Alles in einer App</td>
                      <td className="py-4 px-4">Meist nur Text</td>
                      <td className="py-4 pl-4">Fragmentiert</td>
                    </tr>
                    <tr>
                      <td className="py-4 pr-6 font-medium text-[var(--text-primary)]">Open Source</td>
                      <td className="py-4 px-4 text-[var(--text-primary)] font-medium">Ja (GitHub)</td>
                      <td className="py-4 px-4">Proprietär</td>
                      <td className="py-4 pl-4">Proprietär</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          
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
                      Läuft blitzschnell direkt unter <span className="text-[var(--text-primary)]">opennews-app.pages.dev/app/</span> und lässt sich wie eine native App auf deinem Startbildschirm installieren.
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
                    <a href="https://opennews-app.pages.dev/app/" className="btn-primary btn-magnetic w-full py-3.5 px-6 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2">
                      <span>Web-App jetzt öffnen</span>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6"/></svg>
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
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/></svg>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-base font-semibold">100 % Open Source auf GitHub</h3>
                      <span id="github-live-meta" className="hidden text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.06] text-[var(--text-secondary)]"></span>
                    </div>
                    <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                      Quellcode, Dokumentation und Changelog sind vollständig öffentlich unter <span className="text-[var(--text-primary)]">mixxermannipro/OpenNews</span> einsehbar.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button id="copy-repo-btn" type="button" className="btn-secondary px-4 py-2.5 rounded-full text-xs font-medium">
                    Link kopieren
                  </button>
                  <a href="https://github.com/mixxermannipro/OpenNews" target="_blank" rel="noopener noreferrer" className="btn-primary px-4 py-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5">
                    <span>Repository ansehen</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                </div>
              </div>
            </div>
          </section>

          
          <section id="faq" className="py-24 sm:py-32 px-5 sm:px-8 border-t border-[var(--border-subtle)] scroll-mt-16">
            <div className="max-w-3xl mx-auto">
              <div className="reveal">
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--text-muted)] mb-3">Häufige Fragen</p>
                <h2 className="font-serif text-3xl sm:text-5xl leading-[1.08] tracking-tight">
                  Klar beantwortet.
                </h2>
              </div>

              <div className="mt-12 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)] reveal">
                <div className="faq-item" data-open="true">
                  <button type="button" className="faq-trigger w-full py-5 flex items-center justify-between gap-4 text-left" aria-expanded="true">
                    <span className="text-[15px] sm:text-base font-medium">Was unterscheidet OpenNews von anderen Nachrichten-Apps?</span>
                    <span className="faq-icon text-xl font-light text-[var(--text-muted)] transition-transform duration-300 shrink-0">+</span>
                  </button>
                  <div className="faq-body">
                    <div className="overflow-hidden">
                      <p className="pb-5 text-sm text-[var(--text-secondary)] leading-relaxed">
                        OpenNews arbeitet ohne intransparente Empfehlungs-Algorithmen und ohne Nutzertracking. Du bestimmst deine Quellen in bis zu sechs Sprachen selbst, bekommst verwandte Artikel übersichtlich gebündelt und hast Live-Radio sowie Video-Clips direkt integriert.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="faq-item" data-open="false">
                  <button type="button" className="faq-trigger w-full py-5 flex items-center justify-between gap-4 text-left" aria-expanded="false">
                    <span className="text-[15px] sm:text-base font-medium">Kostet OpenNews etwas oder brauche ich ein Konto?</span>
                    <span className="faq-icon text-xl font-light text-[var(--text-muted)] transition-transform duration-300 shrink-0">+</span>
                  </button>
                  <div className="faq-body">
                    <div className="overflow-hidden">
                      <p className="pb-5 text-sm text-[var(--text-secondary)] leading-relaxed">
                        Nein. OpenNews ist kostenlos, Open Source und funktioniert sofort ohne Anmeldung. Deine Quellen, Lesezeichen und Einstellungen bleiben lokal auf deinem Gerät.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="faq-item" data-open="false">
                  <button type="button" className="faq-trigger w-full py-5 flex items-center justify-between gap-4 text-left" aria-expanded="false">
                    <span className="text-[15px] sm:text-base font-medium">Wie kann ich die Android-App im geschlossenen Alpha-Test ausprobieren?</span>
                    <span className="faq-icon text-xl font-light text-[var(--text-muted)] transition-transform duration-300 shrink-0">+</span>
                  </button>
                  <div className="faq-body">
                    <div className="overflow-hidden">
                      <p className="pb-5 text-sm text-[var(--text-secondary)] leading-relaxed">
                        Tritt einfach mit deinem Google-Play-Konto der offiziellen Google-Testergruppe bei und öffne danach den Play-Store-Testlink im Bereich „Installieren“. Anschließend kannst du die App regulär über Google Play laden und erhältst automatische Updates.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="faq-item" data-open="false">
                  <button type="button" className="faq-trigger w-full py-5 flex items-center justify-between gap-4 text-left" aria-expanded="false">
                    <span className="text-[15px] sm:text-base font-medium">Funktioniert OpenNews auch auf dem iPhone, iPad oder Desktop?</span>
                    <span className="faq-icon text-xl font-light text-[var(--text-muted)] transition-transform duration-300 shrink-0">+</span>
                  </button>
                  <div className="faq-body">
                    <div className="overflow-hidden">
                      <p className="pb-5 text-sm text-[var(--text-secondary)] leading-relaxed">
                        Ja. Über <a href="https://opennews-app.pages.dev/app/" className="underline underline-offset-4 text-[var(--text-primary)]">opennews-app.pages.dev/app/</a> läuft OpenNews als schnelle Progressive Web App auf iOS, iPadOS, macOS, Windows und Linux – inklusive Vollbild-Installation auf dem Homescreen.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="faq-item" data-open="false">
                  <button type="button" className="faq-trigger w-full py-5 flex items-center justify-between gap-4 text-left" aria-expanded="false">
                    <span className="text-[15px] sm:text-base font-medium">Werden Paywalls und Verlagsrechte respektiert?</span>
                    <span className="faq-icon text-xl font-light text-[var(--text-muted)] transition-transform duration-300 shrink-0">+</span>
                  </button>
                  <div className="faq-body">
                    <div className="overflow-hidden">
                      <p className="pb-5 text-sm text-[var(--text-secondary)] leading-relaxed">
                        Ausdrücklich ja. OpenNews umgeht keine Bezahlschranken. Der opt-in Readability-Lesemodus bereitet ausschließlich frei zugängliche Artikel sauber auf und verlinkt immer direkt zum ursprünglichen Verlag.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          
          <section className="py-24 sm:py-32 px-5 sm:px-8 border-t border-[var(--border-subtle)]">
            <div className="max-w-3xl mx-auto text-center reveal">
              <span className="inline-block w-16 h-16 sm:w-20 sm:h-20 mb-7 shadow-xl rounded-[20px] overflow-hidden">
                <span className="hidden dark:block w-full h-full">
                  <img src="/icon-512.png" alt="OpenNews App-Icon" className="w-full h-full object-cover" />
                </span>
                <span className="block dark:hidden w-full h-full">
                  <img src="/favicon.svg" alt="OpenNews App-Icon" className="w-full h-full object-cover" />
                </span>
              </span>

              <h2 className="font-serif text-3xl sm:text-5xl lg:text-6xl leading-[1.06] tracking-tight">
                Bereit für Nachrichten <span className="italic text-[var(--text-secondary)]">ohne Lärm?</span>
              </h2>
              <p className="mt-4 text-base text-[var(--text-secondary)] max-w-lg mx-auto">
                Öffne OpenNews direkt im Browser, werde Android-Alpha-Tester oder schau dir das Projekt auf GitHub an.
              </p>

              <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3">
                <a href="https://opennews-app.pages.dev/app/" className="btn-primary btn-magnetic w-full sm:w-auto px-8 py-3.5 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2">
                  <span>Web-App öffnen</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6"/></svg>
                </a>
                <a href="https://github.com/mixxermannipro/OpenNews" target="_blank" rel="noopener noreferrer" className="btn-secondary btn-magnetic w-full sm:w-auto px-7 py-3.5 rounded-full text-sm font-medium inline-flex items-center justify-center gap-1.5">
                  <span>GitHub öffnen</span>
                  <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>
          </section>
        </main>

        
        <footer className="border-t border-[var(--border-subtle)] py-12 px-5 sm:px-8 pb-28 md:pb-12">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-8 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 shrink-0 rounded-[7px] overflow-hidden">
                  <span className="hidden dark:block w-full h-full">
                    <img src="/icon-512.png" alt="OpenNews" className="w-full h-full object-cover" />
                  </span>
                  <span className="block dark:hidden w-full h-full">
                    <img src="/favicon.svg" alt="OpenNews" className="w-full h-full object-cover" />
                  </span>
                </span>
                <span className="font-semibold text-sm">OpenNews</span>
              </div>

              <nav aria-label="Footer-Links" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[var(--text-secondary)]">
                <a href="https://opennews-app.pages.dev/app/" className="hover:text-[var(--text-primary)] transition-colors">Web-App</a>
                <a href="/features/" className="hover:text-[var(--text-primary)] transition-colors">Funktionen</a>
                <a href="/privatsphaere/" className="hover:text-[var(--text-primary)] transition-colors">Privatsphäre</a>
                <a href="/faq/" className="hover:text-[var(--text-primary)] transition-colors">FAQ</a>
                <a href="https://github.com/mixxermannipro/OpenNews" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--text-primary)] transition-colors">GitHub</a>
                <a href="/changelog/" className="hover:text-[var(--text-primary)] transition-colors">Changelog</a>
                <a href="/en/" className="hover:text-[var(--text-primary)] transition-colors">English</a>
                <a href="/datenschutz/" className="hover:text-[var(--text-primary)] transition-colors">Datenschutz</a>
                <a href="/impressum/" className="hover:text-[var(--text-primary)] transition-colors">Impressum</a>
                <a href="/kontakt/" className="hover:text-[var(--text-primary)] transition-colors">Kontakt</a>
                <a href="https://github.com/mixxermannipro/OpenNews/blob/main/docs/legal/quellen-rechte.md" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--text-primary)] transition-colors">Quellen &amp; Rechte</a>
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
            <a href="https://opennews-app.pages.dev/app/" className="btn-primary px-4 py-2 rounded-full text-xs font-semibold shrink-0">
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

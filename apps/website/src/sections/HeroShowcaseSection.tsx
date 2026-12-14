import { repoUrl, webAppHref } from './shared.tsx';

const MARQUEE_PUBLISHERS = [
  'Deutschlandfunk',
  'tagesschau',
  'ZEIT ONLINE',
  'DER SPIEGEL',
  'ZDFheute',
  'FAZ.NET',
  'Süddeutsche Zeitung',
  'Handelsblatt',
  'BR24',
  'heise online',
  'BBC News',
  'Reuters',
  'Le Monde',
  'El País',
];

export function HeroShowcaseSection() {
  return (
    <>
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
              <a href={webAppHref} className="btn-primary btn-magnetic w-full sm:w-auto px-7 py-3.5 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2">
                <span>Web-App öffnen</span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" /></svg>
              </a>

              <a href="#installieren" className="btn-secondary btn-magnetic w-full sm:w-auto px-6 py-3.5 rounded-full text-sm font-medium inline-flex items-center justify-center gap-2">
                <span>Android-App (Alpha)</span>
              </a>

              <a href={repoUrl} target="_blank" rel="noopener noreferrer" className="px-4 py-3 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors inline-flex items-center gap-1.5">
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
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="13" rx="2" /><path d="M8 21h8M12 17v4" /></svg>
                  <span className="hidden sm:inline">Desktop</span>
                </button>
                <button type="button" data-device="mobile" aria-pressed="false" title="Smartphone App" className="device-btn px-3 py-1.5 rounded-full text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-all">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="2.5" /><path d="M11 18h2" /></svg>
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

                <a href={webAppHref} className="text-[11px] font-medium text-[#A1A9B8] hover:text-white transition-colors inline-flex items-center gap-1">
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
                        <circle cx="485" cy="56" r="24" fill="#F6DF9A" opacity="0.9" />
                        <path d="M0 148 Q 150 96 300 134 T 600 118" fill="none" stroke="rgba(165,220,235,0.45)" strokeWidth="1.4" />
                        <path d="M0 165 Q 150 115 300 152 T 600 138" fill="none" stroke="rgba(165,220,235,0.3)" strokeWidth="1.2" />
                        <path d="M0 182 Q 150 134 300 170 T 600 156" fill="none" stroke="rgba(165,220,235,0.2)" strokeWidth="1" />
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
                          <svg id="sources-chevron" className="w-3.5 h-3.5 transition-transform duration-300" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" /></svg>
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
                          <circle cx="252" cy="36" r="18" fill="#F6DF9A" opacity="0.92" />
                          <path d="M0 95 Q 80 65 160 88 T 320 78" fill="none" stroke="rgba(165,220,235,0.45)" strokeWidth="1.2" />
                          <path d="M0 108 Q 80 78 160 100 T 320 90" fill="none" stroke="rgba(165,220,235,0.3)" strokeWidth="1" />
                          <path d="M0 120 Q 80 90 160 112 T 320 104" fill="none" stroke="rgba(165,220,235,0.2)" strokeWidth="1" />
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
            {[0, 1].map(loopIdx =>
              MARQUEE_PUBLISHERS.flatMap((name, itemIdx) => [
                <span key={`${loopIdx}-${name}`}>{name}</span>,
                ...(loopIdx === 1 && itemIdx === MARQUEE_PUBLISHERS.length - 1
                  ? []
                  : [<span key={`${loopIdx}-${name}-sep`} className="opacity-35">·</span>]),
              ]),
            )}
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
    </>
  );
}

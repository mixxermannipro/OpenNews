import { productData } from '../content/productData.ts';
import type { Locale } from './shared.tsx';

interface TourStep {
  index: string;
  pillLabel: string;
  title: string;
  eyebrow: string;
  description: string;
  bullets: string[];
  primaryShot: string;
  primaryAlt: string;
  secondaryShot?: string;
  secondaryAlt?: string;
}

export function ProductTourSection({ locale = 'de' }: { locale?: Locale }) {
  const isEn = locale === 'en';
  const { sourcesCount, languageCount, starterPacksCount, radioCount } = productData;

  const steps: TourStep[] = isEn
    ? [
        {
          index: '01',
          pillLabel: 'Today',
          eyebrow: 'Today · For you · Latest',
          title: 'Three clear ways to read — sorted on your device',
          description:
            'Start with Today for an editorial broadsheet lead and an optional 2-minute daily briefing, switch to For you for locally learned topic weights, or read Latest strictly chronologically. Filter out paywalled links in one tap with “Free to read”.',
          bullets: [
            'Inline 2-minute daily briefing with audio playback',
            'Zero-API clustering groups multi-outlet reporting on one story',
            'Local personalisation with 21-day decay — never on remote servers',
          ],
          primaryShot: '/screenshots/heute.webp',
          primaryAlt: 'OpenNews Today view with sample lead article and navigation dock',
        },
        {
          index: '02',
          pillLabel: 'Reader',
          eyebrow: 'Distraction-free Reader',
          title: 'Calm reading, perspective comparison & clean sharing',
          description:
            'Open freely accessible articles in a clean reading view with optional newspaper mode, bookmarks, highlights and system read-aloud. Compare how multiple outlets cover a topic without an API key, strip tracking parameters when sharing, or export quote cards.',
          bullets: [
            'Full text defaults on for free & public-service outlets (opt-in elsewhere)',
            'Paywalls are labelled honestly and never bypassed',
            'Direct link back to the original publisher in every article',
          ],
          primaryShot: '/screenshots/artikel.webp',
          primaryAlt: 'OpenNews article reader view with typography controls and action bar',
        },
        {
          index: '03',
          pillLabel: 'Discover',
          eyebrow: 'Discover & Full-Text Search',
          title: `${sourcesCount} feeds, ${starterPacksCount} starter packs & instant local search`,
          description:
            `Browse curated sources across ${languageCount} languages, apply a starter pack with one tap, or search across titles, snippets and offline full texts locally on your device — with highlighted matches and typo-tolerant source lookup.`,
          bullets: [
            'Import and export your entire subscription list via OPML',
            'Create custom Smart Feeds by source, topic, keyword or unread status',
            'Mute noisy domains or keywords without leaving the app',
          ],
          primaryShot: '/screenshots/entdecken.webp',
          primaryAlt: 'OpenNews Discover view with topic search and curated categories',
        },
        {
          index: '04',
          pillLabel: 'Media',
          eyebrow: 'Radio, Clips & Android Widget',
          title: `${radioCount} live stations, vertical clips & home-screen headlines`,
          description:
            'Switch smoothly from reading to listening: public and international live radio streams, short vertical news clips, podcast feeds with Android Auto playback — plus a scrollable Android home-screen widget.',
          bullets: [
            `${radioCount} curated HTTPS radio streams sorted by local play count`,
            'Hide the entire media hub anytime with a single setting',
            'Configurable Android widget with direct feed refresh & compact layout',
          ],
          primaryShot: '/screenshots/medien.webp',
          primaryAlt: 'OpenNews Video and Audio view with channels and short clips',
          secondaryShot: '/screenshots/widget.webp',
          secondaryAlt: 'OpenNews Android home-screen news widget showing headlines',
        },
      ]
    : [
        {
          index: '01',
          pillLabel: 'Heute',
          eyebrow: 'Heute · Für dich · Neueste',
          title: 'Drei klare Startansichten – lokal auf deinem Gerät sortiert',
          description:
            'Starte mit Heute für den ruhigen Aufmacher samt 2-Minuten-Tagesbriefing, wechsle zu Für dich mit lokal gelernten Interessen oder lies Neueste streng chronologisch. Mit „Frei lesbar“ blendest du Paywall-Artikel per Tipp aus.',
          bullets: [
            'Integriertes 2-Minuten-Tagesbriefing zum Lesen oder Anhören',
            'Dubletten-Clustering bündelt Mehrfachberichte zu einem Thema',
            'Lokale Gewichte mit 21-Tage-Zerfall – ohne Cloud-Profil',
          ],
          primaryShot: '/screenshots/heute.webp',
          primaryAlt: 'OpenNews Startseite Heute mit Aufmacher und unterer Navigationspille',
        },
        {
          index: '02',
          pillLabel: 'Reader',
          eyebrow: 'Ablenkungsfreier Reader',
          title: 'Ruhig lesen, Perspektiven vergleichen & sauber teilen',
          description:
            'Freie Artikel liest du in aufgeräumter Typografie mit optionalem Zeitungsmodus, Ordner-Lesezeichen, Markierungen und Vorlesefunktion. Sieh im Zero-API-Perspektivenvergleich, wie mehrere Redaktionen berichten, und teile Links ohne Tracking-Parameter.',
          bullets: [
            'Volltext für freie und öffentlich-rechtliche Quellen direkt nutzbar',
            'Bezahlschranken werden ehrlich markiert und niemals umgangen',
            'Direkter Link zur Originalquelle in jedem Artikel',
          ],
          primaryShot: '/screenshots/artikel.webp',
          primaryAlt: 'OpenNews Artikel-Reader mit Typografie-Steuerung und Aktionsleiste',
        },
        {
          index: '03',
          pillLabel: 'Entdecken',
          eyebrow: 'Entdecken & Volltextsuche',
          title: `${sourcesCount} Feeds, ${starterPacksCount} Starterpakete & schnelle lokale Suche`,
          description:
            `Stöbere in kuratierten Quellen über ${languageCount} Sprachen, aktiviere ein Starterpaket mit einem Tipp oder durchsuche Titel, Vorschauen und Offline-Volltexte lokal auf deinem Gerät – inklusive Tippfehler-Toleranz.`,
          bullets: [
            'Eigene RSS-, Atom-, JSON- und Podcast-Feeds sowie OPML-Import/-Export',
            'Eigene Smart-Feeds nach Quellen, Themen, Stichwörtern oder Ungelesen',
            'Quellen und Begriffe jederzeit stummschalten',
          ],
          primaryShot: '/screenshots/entdecken.webp',
          primaryAlt: 'OpenNews Entdecken-Ansicht mit Suchfeld und Themenkategorien',
        },
        {
          index: '04',
          pillLabel: 'Medien',
          eyebrow: 'Radio, Clips & Widget',
          title: `${radioCount} Live-Sender, kurze Clips & Android-Widget`,
          description:
            'Wechsle nahtlos vom Lesen zum Hören: öffentlich-rechtliche und internationale Radiosender, vertikale Nachrichten-Clips, Podcasts mit Android Auto – und das scrollbare Android-Homescreen-Widget für den schnellen Blick.',
          bullets: [
            `${radioCount} kuratierte HTTPS-Radiostreams plus Android-Auto-Synchronisation`,
            'Medienbereich bei Bedarf mit einem einzigen Schalter ausblenden',
            'Konfigurierbares Android-Widget für Heute, Für dich oder Neueste',
          ],
          primaryShot: '/screenshots/medien.webp',
          primaryAlt: 'OpenNews Video- und Audio-Ansicht mit Kanälen und kurzen Clips',
          secondaryShot: '/screenshots/widget.webp',
          secondaryAlt: 'OpenNews Android-Homescreen-Widget mit aktuellen Schlagzeilen',
        },
      ];

  const feedRadioName = `feed-mode-${locale}`;

  return (
    <section
      id="einblick"
      className="py-20 sm:py-28 px-5 sm:px-8 border-b border-[var(--border-subtle)] scroll-mt-16"
    >
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl scroll-reveal">
          <p className="editorial-kicker text-xs font-semibold uppercase tracking-[0.14em] mb-3">
            {isEn ? 'Product Walkthrough' : 'Einblick in die App'}
          </p>
          <h2 className="font-serif text-3xl sm:text-5xl leading-[1.06] tracking-tight text-[var(--text-primary)]">
            {isEn ? (
              <>
                Built for reading. <span className="italic text-[var(--text-secondary)]">Not for keeping you hooked.</span>
              </>
            ) : (
              <>
                Gebaut fürs Lesen. <span className="italic text-[var(--text-secondary)]">Nicht für endlose Feeds.</span>
              </>
            )}
          </h2>
          <p className="mt-4 text-base text-[var(--text-secondary)] leading-relaxed">
            {isEn
              ? 'Follow the four core screens of OpenNews — scroll through the chapters or jump directly via the view selector.'
              : 'Vier Ansichten zeigen, wie OpenNews im Alltag arbeitet – scrolle durch die Kapitel oder wähle eine Ansicht direkt aus.'}
          </p>
        </div>

        <div className="mt-12 lg:mt-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-6 space-y-10 lg:space-y-16">
            {steps.map((step, idx) => (
              <article
                key={step.index}
                data-tour-chapter={idx}
                className={`tour-chapter pl-5 sm:pl-6 py-2 scroll-reveal ${idx === 0 ? 'is-active' : ''}`}
              >
                <div className="flex items-center gap-3 text-xs font-medium text-[var(--text-muted)]">
                  <span className="font-mono text-[var(--editorial-accent)] font-semibold">{step.index}</span>
                  <span>·</span>
                  <span>{step.eyebrow}</span>
                </div>

                <h3 className="mt-2 font-serif text-2xl sm:text-[1.75rem] leading-snug text-[var(--text-primary)]">
                  <button
                    type="button"
                    data-tour-select={idx}
                    className="text-left hover:text-[var(--editorial-accent)] transition-colors focus-visible:outline-2"
                  >
                    {step.title}
                  </button>
                </h3>

                <p className="mt-3 text-sm sm:text-[15px] text-[var(--text-secondary)] leading-relaxed">
                  {step.description}
                </p>

                <ul className="mt-4 space-y-1.5 text-xs sm:text-[13px] text-[var(--text-secondary)]">
                  {step.bullets.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2">
                      <span className="text-[var(--editorial-accent)] font-semibold mt-0.5" aria-hidden="true">–</span>
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>

                <div className="tour-inline-shot lg:hidden mt-6">
                  <div className={`grid gap-4 ${step.secondaryShot ? 'grid-cols-2 max-w-md' : 'max-w-[260px]'}`}>
                    <div className="device-frame-phone rounded-[26px] overflow-hidden">
                      <img
                        src={step.primaryShot}
                        alt={step.primaryAlt}
                        width="450"
                        height="800"
                        loading="lazy"
                        decoding="async"
                        className="w-full h-auto block"
                      />
                    </div>
                    {step.secondaryShot && (
                      <div className="editorial-card rounded-2xl overflow-hidden self-center p-2">
                        <img
                          src={step.secondaryShot}
                          alt={step.secondaryAlt ?? ''}
                          width="360"
                          height="500"
                          loading="lazy"
                          decoding="async"
                          className="w-full h-auto rounded-xl block"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="tour-sticky-col hidden lg:block lg:col-span-6 lg:sticky lg:top-24">
            <div className="editorial-card rounded-[28px] p-6 xl:p-7">
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-[var(--border-subtle)]">
                <div role="tablist" aria-label={isEn ? 'App walkthrough views' : 'Ansichten der App-Tour'} className="flex flex-wrap gap-1.5">
                  {steps.map((step, idx) => (
                    <button
                      key={step.index}
                      type="button"
                      role="tab"
                      aria-selected={idx === 0}
                      data-tour-tab={idx}
                      className="tour-pill px-3 py-2 rounded-full text-xs font-medium whitespace-nowrap"
                    >
                      {step.index} · {step.pillLabel}
                    </button>
                  ))}
                </div>
                <span id="tour-step-counter" className="text-xs font-mono text-[var(--text-muted)] shrink-0">
                  01 / 04
                </span>
              </div>

              <div className="mt-6 flex items-center justify-center min-h-[470px]">
                {steps.map((step, idx) => (
                  <div
                    key={step.index}
                    data-tour-panel={idx}
                    className={`tour-panel w-full ${idx === 0 ? 'is-active' : ''}`}
                  >
                    <div className={`mx-auto flex items-center justify-center gap-5 ${step.secondaryShot ? 'max-w-lg' : 'max-w-[260px]'}`}>
                      <div className="device-frame-phone rounded-[30px] overflow-hidden w-[250px] shrink-0">
                        <img
                          src={step.primaryShot}
                          alt={step.primaryAlt}
                          width="450"
                          height="800"
                          loading="lazy"
                          decoding="async"
                          className="w-full h-auto block"
                        />
                      </div>
                      {step.secondaryShot && (
                        <div className="editorial-card rounded-2xl p-2.5 w-[205px] shrink-0">
                          <img
                            src={step.secondaryShot}
                            alt={step.secondaryAlt ?? ''}
                            width="360"
                            height="500"
                            loading="lazy"
                            decoding="async"
                            className="w-full h-auto rounded-xl block"
                          />
                        </div>
                      )}
                    </div>
                    <p className="mt-4 text-center text-xs text-[var(--text-muted)]">
                      {step.eyebrow} — {isEn ? 'Captured with OpenNews sample feeds' : 'Echte Aufnahme mit OpenNews-Beispieldaten'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* CSS-native 3-Mode Feed Switcher (works identically with and without JavaScript!) */}
        <div className="feed-switcher mt-16 sm:mt-20 editorial-card rounded-[28px] p-6 sm:p-9 scroll-reveal">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6">
              <p className="editorial-kicker text-xs font-semibold uppercase tracking-[0.14em] mb-2">
                {isEn ? 'Switch Views Yourself' : 'Startansichten umschalten'}
              </p>
              <h3 className="font-serif text-2xl sm:text-3xl leading-tight text-[var(--text-primary)]">
                {isEn ? 'Agenda, personal weights or pure timeline' : 'Tagesagenda, deine Interessen oder chronologisch'}
              </h3>
              <p className="mt-3 text-sm sm:text-[15px] text-[var(--text-secondary)] leading-relaxed">
                {isEn
                  ? 'Every feed mode uses the exact same local sources and switches cleanly without extra tracking.'
                  : 'Alle drei Startansichten greifen auf dieselben selbst gewählten Quellen zu – ohne Algorithmus-Blackbox.'}
              </p>

              <div className="css-tabs-bar mt-6" role="radiogroup" aria-label={isEn ? 'Feed view modes' : 'Startseiten-Modi'}>
                <input
                  id={`${feedRadioName}-heute`}
                  type="radio"
                  name={feedRadioName}
                  value="heute"
                  defaultChecked
                  className="css-tabs-input fm-heute"
                />
                <label htmlFor={`${feedRadioName}-heute`} className="css-tabs-label">
                  {isEn ? 'Today' : 'Heute'}
                </label>

                <input
                  id={`${feedRadioName}-fuer-dich`}
                  type="radio"
                  name={feedRadioName}
                  value="fuer-dich"
                  className="css-tabs-input fm-fuer-dich"
                />
                <label htmlFor={`${feedRadioName}-fuer-dich`} className="css-tabs-label">
                  {isEn ? 'For you' : 'Für dich'}
                </label>

                <input
                  id={`${feedRadioName}-neueste`}
                  type="radio"
                  name={feedRadioName}
                  value="neueste"
                  className="css-tabs-input fm-neueste"
                />
                <label htmlFor={`${feedRadioName}-neueste`} className="css-tabs-label">
                  {isEn ? 'Latest' : 'Neueste'}
                </label>
              </div>

              <div className="mt-5 text-sm text-[var(--text-secondary)] min-h-[3.25rem]">
                <p className="feed-shot-heute">
                  {isEn
                    ? 'Today pairs a clear lead story with bundled coverage and an optional 2-minute daily briefing.'
                    : 'Heute hebt wichtige Meldungen aus deinen Quellen hervor und bietet auf Wunsch das 2-Minuten-Tagesbriefing.'}
                </p>
                <p className="feed-shot-fuer-dich">
                  {isEn
                    ? 'For you ranks the last 48 hours using local topic, source and format weights stored solely on your device.'
                    : 'Für dich gewichtet die letzten 48 Stunden lokal nach Themen, Quellen und Formaten – alles bleibt auf deinem Gerät.'}
                </p>
                <p className="feed-shot-neueste">
                  {isEn
                    ? 'Latest disables personal ranking completely and lists every post strictly by publication time.'
                    : 'Neueste verzichtet vollständig auf Gewichtung und sortiert alle Meldungen streng nach Veröffentlichungszeit.'}
                </p>
              </div>
            </div>

            <div className="lg:col-span-6 flex justify-center">
              <div className="device-frame-phone rounded-[28px] overflow-hidden w-[236px] sm:w-[255px]">
                <img
                  src="/screenshots/heute.webp"
                  alt={isEn ? 'OpenNews Today mode screenshot' : 'OpenNews Ansicht Heute'}
                  width="450"
                  height="800"
                  loading="lazy"
                  decoding="async"
                  className="feed-shot-heute w-full h-auto"
                />
                <img
                  src="/screenshots/fuer-dich.webp"
                  alt={isEn ? 'OpenNews For you mode screenshot' : 'OpenNews Ansicht Für dich'}
                  width="450"
                  height="800"
                  loading="lazy"
                  decoding="async"
                  className="feed-shot-fuer-dich w-full h-auto"
                />
                <img
                  src="/screenshots/neueste.webp"
                  alt={isEn ? 'OpenNews Latest mode screenshot' : 'OpenNews Ansicht Neueste'}
                  width="450"
                  height="800"
                  loading="lazy"
                  decoding="async"
                  className="feed-shot-neueste w-full h-auto"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

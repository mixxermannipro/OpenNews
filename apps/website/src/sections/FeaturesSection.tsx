import { productData } from '../content/productData.ts';
import type { Locale } from './shared.tsx';

export function FeaturesSection({ locale = 'de' }: { locale?: Locale }) {
  const isEn = locale === 'en';
  const {
    sourcesCount,
    languageCount,
    languages,
    starterPacksCount,
    starterPacks,
    radioCount,
    featuredRadioStations,
    offlinePackMax,
  } = productData;

  const packLabels = starterPacks.slice(0, 6).map((pack) => pack.label);
  const offlineTextDe = offlinePackMax
    ? `Offline-Paket für bis zu ${offlinePackMax} Artikel zum Mitnehmen`
    : 'Offline-Paket zum Mitnehmen für unterwegs';
  const offlineTextEn = offlinePackMax
    ? `Offline reading pack saving up to ${offlinePackMax} articles`
    : 'Offline reading pack for reading on the go';

  return (
    <section
      id="funktionen"
      className="py-20 sm:py-28 px-5 sm:px-8 border-b border-[var(--border-subtle)] scroll-mt-16"
    >
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 scroll-reveal">
          <div className="max-w-2xl">
            <p className="editorial-kicker text-xs font-semibold uppercase tracking-[0.14em] mb-3">
              {isEn ? 'Capabilities' : 'Funktionen'}
            </p>
            <h2 className="font-serif text-3xl sm:text-5xl leading-[1.06] tracking-tight text-[var(--text-primary)]">
              {isEn ? (
                <>
                  Quiet design. <span className="italic text-[var(--text-secondary)]">Practical depth.</span>
                </>
              ) : (
                <>
                  Ruhige Oberfläche. <span className="italic text-[var(--text-secondary)]">Durchdachte Tiefe.</span>
                </>
              )}
            </h2>
          </div>

          <a
            href={isEn ? '/en/features/' : '/features/'}
            className="text-sm font-medium text-[var(--text-primary)] underline underline-offset-4 hover:text-[var(--editorial-accent)] transition-colors min-h-[44px] inline-flex items-center"
          >
            {isEn ? 'All features on one page →' : 'Alle Funktionen im Detail →'}
          </a>
        </div>

        <div className="mt-12 grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Pillar 1: Feeds, Languages, OPML */}
          <article className="editorial-card rounded-[24px] p-6 sm:p-8 flex flex-col justify-between scroll-reveal">
            <div>
              <p className="text-xs font-mono text-[var(--editorial-accent)] font-semibold">01 · {isEn ? 'SOURCES & OPML' : 'QUELLEN & OPML'}</p>
              <h3 className="mt-3 font-serif text-2xl text-[var(--text-primary)] leading-snug">
                {isEn
                  ? `${sourcesCount} curated feeds across ${languageCount} languages`
                  : `${sourcesCount} kuratierte Feeds in ${languageCount} Sprachen`}
              </h3>
              <p className="mt-3 text-sm text-[var(--text-secondary)] leading-relaxed">
                {isEn
                  ? `Combine German, international and specialist feeds side by side, start fast with ${starterPacksCount} starter packs, or import your existing subscriptions via OPML.`
                  : `Kombiniere deutschsprachige und internationale Redaktionen in einer Liste, nutze ${starterPacksCount} Starterpakete oder importiere deine Abos per OPML.`}
              </p>

              <div className="mt-5 flex flex-wrap gap-1.5" aria-label={isEn ? 'Supported catalog languages' : 'Unterstützte Katalogsprachen'}>
                {languages.map((lang) => (
                  <span
                    key={lang.code}
                    className="px-2.5 py-1 rounded-full text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                  >
                    {lang.autonym}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-[var(--border-subtle)]">
              <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-2">
                {isEn ? 'Included starter packs' : 'Beispiele aus den Starterpaketen'}
              </p>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {packLabels.join(' · ')}
              </p>
            </div>
          </article>

          {/* Pillar 2: Radio, Briefing, Widget & Offline */}
          <article className="editorial-card rounded-[24px] p-6 sm:p-8 flex flex-col justify-between scroll-reveal scroll-reveal-delay-1">
            <div>
              <p className="text-xs font-mono text-[var(--editorial-accent)] font-semibold">02 · {isEn ? 'AUDIO, RADIO & OFFLINE' : 'AUDIO, RADIO & UNTERWEGS'}</p>
              <h3 className="mt-3 font-serif text-2xl text-[var(--text-primary)] leading-snug">
                {isEn
                  ? `${radioCount} live radio streams, clips & widget`
                  : `${radioCount} Live-Radiosender, Clips & Widget`}
              </h3>
              <p className="mt-3 text-sm text-[var(--text-secondary)] leading-relaxed">
                {isEn
                  ? 'Listen to curated HTTPS news and culture streams, watch vertical video clips, sync podcasts to Android Auto or save articles offline.'
                  : 'Höre kuratierte HTTPS-Nachrichten- und Kultursender, sieh kurze Video-Clips, synchronisiere Podcasts mit Android Auto oder lade Artikel für unterwegs.'}
              </p>

              <div className="mt-5 editorial-art-frame rounded-2xl overflow-hidden grid grid-cols-5 items-center">
                <img
                  src="/art/editorial-radio-waves.webp"
                  alt={isEn ? 'Abstract acoustic wave printmaking illustration' : 'Abstrakte Illustration konzentrischer Radiowellen'}
                  width="960"
                  height="720"
                  loading="lazy"
                  decoding="async"
                  className="editorial-art-img col-span-3 w-full h-36 object-cover block"
                />
                <div className="col-span-2 p-2">
                  <img
                    src="/screenshots/widget.webp"
                    alt={isEn ? 'OpenNews Android home-screen widget' : 'OpenNews Android-Homescreen-Widget'}
                    width="360"
                    height="500"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-32 object-cover object-top rounded-lg block"
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-[var(--border-subtle)] space-y-1.5 text-xs text-[var(--text-secondary)]">
              <p className="text-[var(--text-primary)] font-medium">
                {featuredRadioStations.slice(0, 4).join(' · ')}
              </p>
              <p>{isEn ? offlineTextEn : offlineTextDe}</p>
            </div>
          </article>

          {/* Pillar 3: Reader, Publisher Respect, Optional AI */}
          <article className="editorial-card rounded-[24px] p-6 sm:p-8 flex flex-col justify-between scroll-reveal scroll-reveal-delay-2">
            <div>
              <p className="text-xs font-mono text-[var(--editorial-accent)] font-semibold">03 · {isEn ? 'READER & FAIRNESS' : 'READER & VERLAGSRECHTE'}</p>
              <h3 className="mt-3 font-serif text-2xl text-[var(--text-primary)] leading-snug">
                {isEn
                  ? 'Publisher-safe reader & optional AI tools'
                  : 'Respektvoller Reader & optionale Werkzeuge'}
              </h3>
              <p className="mt-3 text-sm text-[var(--text-secondary)] leading-relaxed">
                {isEn
                  ? 'Clean Readability mode works out of the box for free & public-service sources, respects publisher opt-outs, strips tracking links, and creates shareable quote cards locally.'
                  : 'Der Lesemodus bereitet freie und öffentlich-rechtliche Texte sauber auf, achtet Verlags-Opt-outs, entfernt Tracking-Parameter aus Links und erzeugt Zitat-Karten lokal.'}
              </p>

              <ul className="mt-5 space-y-2.5 text-xs sm:text-[13px] text-[var(--text-secondary)]">
                <li className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                  <span className="font-semibold text-[var(--text-primary)] block">
                    {isEn ? 'Zero-API perspective comparison' : 'Perspektivenvergleich ohne API-Schlüssel'}
                  </span>
                  {isEn
                    ? 'See headlines and focus keywords from multiple outlets covering the same story.'
                    : 'Vergleiche Schlagzeilen und Schwerpunkte mehrerer Redaktionen direkt im Artikel.'}
                </li>
                <li className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                  <span className="font-semibold text-[var(--text-primary)] block">
                    {isEn ? 'Optional BYOK AI & on-device tools' : 'Optionale KI & lokale Übersetzung'}
                  </span>
                  {isEn
                    ? 'Summaries, article Q&A or cloud voices run only if you configure your own provider or local on-device model.'
                    : 'Zusammenfassungen, Rückfragen oder Cloud-Stimmen laufen nur, wenn du selbst einen Anbieter oder ein lokales Modell einrichtest.'}
                </li>
              </ul>
            </div>

            <div className="mt-6 pt-5 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
              {isEn
                ? 'Paywalls are always marked clearly and never bypassed.'
                : 'Bezahlschranken bleiben konsequent geschützt und werden nie umgangen.'}
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

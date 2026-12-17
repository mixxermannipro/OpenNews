import { productData } from '../content/productData.ts';
import { site } from '../content/site.ts';
import { repoUrl, webAppHref, type Locale } from './shared.tsx';

export function HeroShowcaseSection({ locale = 'de' }: { locale?: Locale }) {
  const isEn = locale === 'en';
  const { version, license, sourcesCount, languageCount, starterPacksCount, radioCount } = productData;

  return (
    <section
      id="top"
      className="relative pt-24 sm:pt-32 lg:pt-36 pb-16 sm:pb-24 px-5 sm:px-8 border-b border-[var(--border-subtle)] overflow-x-clip"
    >
      <div className="hero-backdrop-wrap" aria-hidden="true">
        <img
          src="/art/editorial-hero-bg.webp"
          alt=""
          width="1600"
          height="900"
          className="hero-backdrop-img"
        />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6">
            <p className="editorial-kicker text-xs font-semibold tracking-[0.14em] uppercase">
              {isEn
                ? `Open Source (${license}) · Web App & Android · v${version}`
                : `Open Source (${license}) · Web-App & Android · v${version}`}
            </p>

            <h1 className="font-serif text-[2.5rem] sm:text-5xl lg:text-[3.75rem] leading-[1.03] tracking-[-0.025em] font-normal mt-4 text-[var(--text-primary)]">
              {isEn ? (
                <>
                  <span className="block">Your news.</span>
                  <span className="block">Your sources.</span>
                  <span className="block italic text-[var(--text-secondary)]">Your overview.</span>
                </>
              ) : (
                <>
                  <span className="block">Deine Nachrichten.</span>
                  <span className="block">Deine Quellen.</span>
                  <span className="block italic text-[var(--text-secondary)]">Dein Überblick.</span>
                </>
              )}
            </h1>

            <p className="mt-5 sm:mt-6 text-base sm:text-[17px] text-[var(--text-secondary)] max-w-xl leading-relaxed">
              {isEn
                ? `OpenNews brings together ${sourcesCount} curated feeds in ${languageCount} languages, ${radioCount} live radio stations, video clips and a calm reader in one open-source app. Start right in your browser or on Android — with no account, no ads and no user tracking.`
                : `OpenNews bündelt ${sourcesCount} kuratierte Feeds in ${languageCount} Sprachen, ${radioCount} Live-Radiosender, Video-Clips und einen ruhigen Reader in einer offenen App. Sofort nutzbar im Browser oder auf Android – ohne Konto, ohne Werbung und ohne Tracking.`}
            </p>

            <div className="mt-8 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              <a
                href={webAppHref}
                className="btn-primary min-h-[48px] px-7 py-3 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <span>{isEn ? 'Open web app' : 'Web-App öffnen'}</span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
                </svg>
              </a>

              <a
                href="#installieren"
                className="btn-secondary min-h-[48px] px-6 py-3 rounded-full text-sm font-medium inline-flex items-center justify-center gap-2 bg-[var(--bg-surface)]/80"
              >
                <span>
                  {site.playStoreUrl
                    ? isEn ? 'Android app (Google Play)' : 'Android-App (Google Play)'
                    : isEn ? 'Android test (Google Play)' : 'Android-Test (Google Play)'}
                </span>
              </a>

              <a
                href={repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-3 py-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center gap-1 transition-colors"
              >
                <span>GitHub</span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>

            <dl className="mt-10 pt-6 border-t border-[var(--border-subtle)] grid grid-cols-2 sm:grid-cols-4 gap-x-5 gap-y-4">
              <div>
                <dt className="text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  {isEn ? 'Feeds' : 'Feeds'}
                </dt>
                <dd className="font-serif text-2xl sm:text-[1.75rem] text-[var(--text-primary)] mt-0.5">
                  {sourcesCount}
                </dd>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {isEn ? '+ custom RSS & OPML' : '+ eigene RSS & OPML'}
                </p>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  {isEn ? 'Languages' : 'Sprachen'}
                </dt>
                <dd className="font-serif text-2xl sm:text-[1.75rem] text-[var(--text-primary)] mt-0.5">
                  {languageCount}
                </dd>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {starterPacksCount} {isEn ? 'starter packs' : 'Starterpakete'}
                </p>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  {isEn ? 'Live Radio' : 'Live-Radio'}
                </dt>
                <dd className="font-serif text-2xl sm:text-[1.75rem] text-[var(--text-primary)] mt-0.5">
                  {radioCount}
                </dd>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {isEn ? 'HTTPS & Android Auto' : 'HTTPS & Android Auto'}
                </p>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  {isEn ? 'Tracking' : 'Tracker'}
                </dt>
                <dd className="font-serif text-2xl sm:text-[1.75rem] text-[var(--text-primary)] mt-0.5">
                  0
                </dd>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {isEn ? 'No ads or login' : 'Ohne Werbung & Konto'}
                </p>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-6">
            <figure>
              <div className="relative">
                <div className="device-frame-desktop rounded-2xl overflow-hidden">
                  <div className="h-7 px-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                    <span className="font-medium text-[var(--text-secondary)]">opennews-app.pages.dev/app/</span>
                    <span>{isEn ? 'Web App · Today' : 'Web-App · Heute'}</span>
                  </div>
                  <img
                    src="/screenshots/desktop-heute-light.webp"
                    alt={
                      isEn
                        ? 'OpenNews desktop web app showing the Today broadsheet view with sample articles in light mode'
                        : 'OpenNews Desktop-Web-App mit der Startseite Heute und Beispieldaten im hellen Design'
                    }
                    width="1280"
                    height="920"
                    decoding="async"
                    fetchPriority="high"
                    className="block dark:hidden w-full h-auto"
                  />
                  <img
                    src="/screenshots/desktop-heute.webp"
                    alt={
                      isEn
                        ? 'OpenNews desktop web app showing the Today broadsheet view with sample articles in dark mode'
                        : 'OpenNews Desktop-Web-App mit der Startseite Heute und Beispieldaten im dunklen Design'
                    }
                    width="1280"
                    height="920"
                    decoding="async"
                    fetchPriority="high"
                    className="hidden dark:block w-full h-auto"
                  />
                </div>

                <div
                  id="hero-phone-parallax"
                  className="device-frame-phone hidden sm:block w-[160px] xl:w-[186px] rounded-[24px] overflow-hidden sm:absolute sm:-bottom-6 sm:-right-3 lg:-right-4"
                >
                  <img
                    src="/screenshots/heute.webp"
                    alt={
                      isEn
                        ? 'OpenNews Android app view Today with sample data'
                        : 'OpenNews Android-App-Ansicht Heute mit Beispieldaten'
                    }
                    width="450"
                    height="800"
                    decoding="async"
                    className="w-full h-auto block"
                  />
                </div>
              </div>

              <figcaption className="mt-4 sm:mt-8 sm:pr-48 xl:pr-52 text-xs text-[var(--text-muted)]">
                {isEn
                  ? 'Real OpenNews product views (Web App & Android) captured with sample data.'
                  : 'Echte Produktansichten aus OpenNews (Web-App & Android) mit Beispieldaten.'}
              </figcaption>
            </figure>
          </div>
        </div>
      </div>
    </section>
  );
}

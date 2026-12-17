import { productData } from '../content/productData.ts';
import { site } from '../content/site.ts';
import { PLAY_TEST_URL, TESTER_GROUP_URL, repoUrl, webAppHref, type Locale } from './shared.tsx';

export function InstallSection({ locale = 'de' }: { locale?: Locale }) {
  const isEn = locale === 'en';
  const { version, versionCode, latestReleaseDate, changelogEntries, license } = productData;
  const latestRelease = changelogEntries[0];
  const pwaRadioName = `pwa-guide-${locale}`;

  const webAppDisplay = (() => {
    try {
      const parsed = new URL(webAppHref);
      return `${parsed.host}${parsed.pathname}`;
    } catch {
      return webAppHref;
    }
  })();

  return (
    <section
      id="installieren"
      className="py-20 sm:py-28 px-5 sm:px-8 border-b border-[var(--border-subtle)] scroll-mt-16"
    >
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl scroll-reveal">
          <p className="editorial-kicker text-xs font-semibold uppercase tracking-[0.14em] mb-3">
            {isEn ? 'Platforms & Release' : 'Verfügbarkeit'}
          </p>
          <h2 className="font-serif text-3xl sm:text-5xl leading-[1.06] tracking-tight text-[var(--text-primary)]">
            {isEn ? (
              <>
                Open in your browser. <span className="italic text-[var(--text-secondary)]">Or test on Android.</span>
              </>
            ) : (
              <>
                Sofort im Browser. <span className="italic text-[var(--text-secondary)]">Oder als Android-App.</span>
              </>
            )}
          </h2>
          <p className="mt-4 text-base text-[var(--text-secondary)] leading-relaxed">
            {site.playStoreUrl
              ? isEn
                ? 'Launch the web app immediately on desktop, iOS or Android — or install the native Android app directly from Google Play.'
                : 'Starte sofort über die Web-App auf Desktop, iOS oder Android – oder lade die native Android-App direkt bei Google Play.'
              : isEn
                ? 'Launch the web app immediately across desktop, iOS and Android — or join the closed Google Play test track for the native Android app.'
                : 'Starte sofort ohne Installation über die Web-App – oder nimm am geschlossenen Test der nativen Android-App bei Google Play teil.'}
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Card 1: Web App & PWA */}
          <div className="editorial-card rounded-[28px] p-6 sm:p-8 flex flex-col justify-between scroll-reveal">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  {isEn ? 'Desktop · iOS · iPadOS · Android' : 'Desktop · iOS · iPadOS · Android'}
                </span>
                <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
                  {isEn ? 'Live Web App & PWA' : 'Live Web-App & PWA'}
                </span>
              </div>

              <h3 className="mt-4 font-serif text-2xl sm:text-[1.75rem] text-[var(--text-primary)]">
                {isEn ? 'Web app & home-screen PWA' : 'Web-App & Installation als PWA'}
              </h3>
              <p className="mt-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
                {isEn ? (
                  <>
                    Runs directly at <span className="text-[var(--text-primary)] font-medium">{webAppDisplay}</span> with offline reading pack and background updates.
                  </>
                ) : (
                  <>
                    Läuft direkt unter <span className="text-[var(--text-primary)] font-medium">{webAppDisplay}</span> und lässt sich auf Smartphone und Desktop wie eine App installieren.
                  </>
                )}
              </p>

              <div className="pwa-switcher mt-6 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-4">
                <div className="css-tabs-bar" role="radiogroup" aria-label={isEn ? 'PWA installation tips' : 'PWA-Installationshinweise'}>
                  <input
                    id={`${pwaRadioName}-ios`}
                    type="radio"
                    name={pwaRadioName}
                    value="ios"
                    defaultChecked
                    className="css-tabs-input pwa-ios"
                  />
                  <label htmlFor={`${pwaRadioName}-ios`} className="css-tabs-label">
                    iOS Safari
                  </label>

                  <input
                    id={`${pwaRadioName}-desktop`}
                    type="radio"
                    name={pwaRadioName}
                    value="desktop"
                    className="css-tabs-input pwa-desktop"
                  />
                  <label htmlFor={`${pwaRadioName}-desktop`} className="css-tabs-label">
                    Desktop
                  </label>

                  <input
                    id={`${pwaRadioName}-android`}
                    type="radio"
                    name={pwaRadioName}
                    value="android"
                    className="css-tabs-input pwa-android"
                  />
                  <label htmlFor={`${pwaRadioName}-android`} className="css-tabs-label">
                    Android Chrome
                  </label>
                </div>

                <div className="mt-3.5 text-xs sm:text-[13px] text-[var(--text-secondary)] leading-relaxed">
                  <p className="pwa-panel-ios">
                    {isEn
                      ? 'Open /app/ in Safari, tap the Share button and choose “Add to Home Screen”. OpenNews then launches full-screen without browser bars.'
                      : 'Öffne /app/ in Safari, tippe auf das Teilen-Symbol und wähle „Zum Home-Bildschirm“. OpenNews startet danach im Vollbild ohne Browserleiste.'}
                  </p>
                  <p className="pwa-panel-desktop">
                    {isEn
                      ? 'Open opennews-app.pages.dev/app/ in Chrome, Edge or Brave and click “Install OpenNews” in the address bar for a dedicated window.'
                      : 'Öffne opennews-app.pages.dev/app/ in Chrome, Edge oder Brave und klicke rechts in der Adressleiste auf „OpenNews installieren“ für ein eigenes Fenster.'}
                  </p>
                  <p className="pwa-panel-android">
                    {isEn
                      ? 'Open /app/ in Chrome, open the menu (⋮) and tap “Install app” — or join the native Android test track on the right.'
                      : 'Öffne /app/ in Chrome, tippe oben rechts auf das Menü (⋮) und wähle „App installieren“ – oder nutze den nativen Android-Test rechts.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-7">
              <a
                href={webAppHref}
                className="btn-primary w-full min-h-[48px] py-3 px-6 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <span>{isEn ? 'Launch web app now' : 'Web-App jetzt öffnen'}</span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
                </svg>
              </a>
            </div>
          </div>

          {/* Card 2: Android App (honestly distinguishes closed testing vs public Play listing) */}
          <div className="editorial-card rounded-[28px] p-6 sm:p-8 flex flex-col justify-between scroll-reveal scroll-reveal-delay-1">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  Google Play · Widget · Android Auto
                </span>
                <span className="text-xs font-medium px-2.5 py-1 rounded-full border border-[var(--border-strong)] text-[var(--text-primary)]">
                  {site.playStoreUrl
                    ? isEn ? 'Google Play' : 'Google Play'
                    : isEn ? 'Closed Test Track' : 'Geschlossener Test'}
                </span>
              </div>

              <h3 className="mt-4 font-serif text-2xl sm:text-[1.75rem] text-[var(--text-primary)]">
                {site.playStoreUrl
                  ? isEn ? 'Native Android app' : 'Native Android-App'
                  : isEn ? 'Test the native Android app' : 'Android-App im geschlossenen Test'}
              </h3>

              {site.playStoreUrl ? (
                <>
                  <p className="mt-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
                    {isEn
                      ? 'Built with Capacitor 8 for Android: includes direct on-device feed fetching, encrypted keystore secrets, home-screen widget, battery-friendly 30/60-min feed checks and Android Auto.'
                      : 'Gebaut mit Capacitor 8 für Android: lädt Feeds direkt vom Gerät, speichert optionale Schlüssel im Android Keystore und bringt Widget sowie Android Auto mit.'}
                  </p>
                  <div className="mt-7">
                    <a
                      href={site.playStoreUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary w-full min-h-[48px] py-3 px-6 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2"
                    >
                      <span>{isEn ? 'Open on Google Play' : 'Bei Google Play öffnen'}</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                </>
              ) : (
                <>
                  <p className="mt-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
                    {isEn
                      ? 'The native Android app (with home-screen widget, direct fetching and Android Auto) is currently available via Google Play closed testing — not yet listed publicly on the Play Store:'
                      : 'Die native Android-App (mit Widget, Direkt-Abruf und Android Auto) läuft derzeit als geschlossener Test über Google Play – noch ohne öffentliche Store-Listung:'}
                  </p>

                  <ol className="mt-6 space-y-3 text-sm">
                    <li className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5 text-[var(--text-primary)]">
                        1
                      </span>
                      <div className="text-xs sm:text-[13px]">
                        <p className="font-semibold text-[var(--text-primary)]">
                          {isEn ? 'Join the tester group' : 'Testergruppe beitreten'}
                        </p>
                        <p className="text-[var(--text-secondary)] mt-0.5">
                          {isEn
                            ? 'Join the official Google tester group with your Google account.'
                            : 'Tritt mit deinem Google-Konto der offiziellen Google-Testergruppe bei.'}
                        </p>
                      </div>
                    </li>
                    <li className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5 text-[var(--text-primary)]">
                        2
                      </span>
                      <div className="text-xs sm:text-[13px]">
                        <p className="font-semibold text-[var(--text-primary)]">
                          {isEn ? 'Opt in via Google Play testing' : 'Über Google-Play-Testlink laden'}
                        </p>
                        <p className="text-[var(--text-secondary)] mt-0.5">
                          {isEn
                            ? 'Open the Play testing page afterwards to install OpenNews and receive updates.'
                            : 'Öffne danach den Google-Play-Testlink, um OpenNews regulär zu installieren.'}
                        </p>
                      </div>
                    </li>
                  </ol>
                </>
              )}
            </div>

            {!site.playStoreUrl && (
              <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <a
                  href={TESTER_GROUP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary min-h-[48px] py-3 px-4 rounded-full text-xs sm:text-[13px] font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <span>{isEn ? '1. Tester group' : '1. Testergruppe'}</span>
                  <span aria-hidden="true">↗</span>
                </a>
                <a
                  href={PLAY_TEST_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary min-h-[48px] py-3 px-4 rounded-full text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <span>{isEn ? '2. Google Play Test' : '2. Google Play Test'}</span>
                  <span aria-hidden="true">↗</span>
                </a>
              </div>
            )}
          </div>
        </div>

        {/* Honest platform status & automatic release bar */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 scroll-reveal">
          <div className="lg:col-span-5 editorial-card rounded-[24px] p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {isEn ? 'Platform note · iOS / WidgetKit' : 'Plattformhinweis · iOS / WidgetKit'}
            </p>
            <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
              {isEn
                ? 'On iPhone and iPad, OpenNews runs as a Progressive Web App via Safari. A native iOS app or WidgetKit widget is currently not built or available.'
                : 'Auf iPhone und iPad läuft OpenNews als Web-App / PWA über Safari. Eine native iOS-App oder ein iOS-WidgetKit-Widget ist derzeit nicht gebaut und nicht verfügbar.'}
            </p>
          </div>

          <div className="lg:col-span-7 editorial-card rounded-[24px] p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--editorial-accent)]">
                  {isEn
                    ? `Current Release · Version ${version} (Build ${versionCode})`
                    : `Aktueller Stand · Version ${version} (Build ${versionCode})`}
                </p>
                <span className="text-xs text-[var(--text-muted)]">
                  {latestReleaseDate} · {license}
                </span>
              </div>
              <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                {latestRelease?.highlights[0] ? (
                  latestRelease.highlights[0].label ? (
                    <>
                      <strong className="font-semibold text-[var(--text-primary)]">
                        {latestRelease.highlights[0].label}:
                      </strong>{' '}
                      {latestRelease.highlights[0].text}
                    </>
                  ) : (
                    latestRelease.highlights[0].text
                  )
                ) : (
                  latestRelease?.summary ??
                  (isEn
                    ? 'Public source code, changelog and documentation on GitHub.'
                    : 'Quellcode, Dokumentation und Changelog öffentlich auf GitHub.')
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <a
                href="/changelog/"
                className="btn-secondary min-h-[44px] px-4 py-2 rounded-full text-xs font-medium inline-flex items-center"
              >
                {isEn ? 'Release notes' : 'Changelog ansehen'}
              </a>
              <button
                id="copy-repo-btn"
                type="button"
                className="btn-secondary min-h-[44px] px-4 py-2 rounded-full text-xs font-medium inline-flex items-center"
              >
                {isEn ? 'Copy GitHub link' : 'GitHub-Link kopieren'}
              </button>
              <a
                href={repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary min-h-[44px] px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <span>{isEn ? 'Source on GitHub' : 'Quellcode auf GitHub'}</span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

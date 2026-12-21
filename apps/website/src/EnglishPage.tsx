import { LandingPage } from './LandingPage.tsx';
import type { Route } from './content/meta.ts';
import { productData } from './content/productData.ts';
import { site } from './content/site.ts';

function Arrow() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M4 12h15m-6-6 6 6-6 6" />
    </svg>
  );
}

function Brand() {
  return (
    <a className="brand" href="/en/">
      <img src="/icon-192.png" alt="" width="32" height="32" />
      OpenNews
    </a>
  );
}

const webAppHref = () => site.webAppUrl ?? 'https://opennews-app.pages.dev/app/';

function EnglishFeatures() {
  const {
    version,
    license,
    sourcesCount,
    languageCount,
    languages,
    starterPacksCount,
    radioCount,
    offlinePackMax,
  } = productData;
  const languageNames = languages.map((l) => l.nameEn).join(', ');
  const offlineText = offlinePackMax
    ? `The offline reading pack downloads up to ${offlinePackMax} recent articles to read without a connection.`
    : 'The offline reading pack downloads recent articles to take along and read without a connection.';

  return (
    <article className="wrap prose">
      <h1>OpenNews features</h1>
      <p className="legal-meta">
        Version {version} · Free · Open source ({license}) · No account · No tracking · No ads
      </p>

      <h2>Your sources, bundled perspectives</h2>
      <p>
        OpenNews starts with {sourcesCount} curated feeds and {starterPacksCount} starter packs across {languageCount} languages ({languageNames}).
        Related reporting is grouped side by side so you can compare perspectives with the zero-API perspective view instead of relying on an opaque algorithm. Add custom RSS, Atom, JSON or podcast feeds, import and export OPML lists, and mute sources or keywords anytime.
      </p>

      <h2>Today, For you &amp; Latest</h2>
      <p>
        Switch between three clear reading modes: Today highlights top stories alongside an inline 2-minute daily briefing, For you orders the last 48 hours using local topic weights with 21-day decay, and Latest stays strictly chronological. A one-tap “Free to read” filter helps surface freely accessible articles first.
      </p>

      <h2>Radio, clips and a daily briefing</h2>
      <p>
        More than {radioCount} curated HTTPS live radio stations, vertical video clips and a daily audio briefing are built in — including Android Auto sync for listening in the car. The entire media hub can be hidden with a single preference switch.
      </p>

      <h2>Offline pack &amp; Android widget</h2>
      <p>
        A configurable Android home-screen widget shows headlines without opening the app. {offlineText} On iPhone and iPad, OpenNews runs via the Progressive Web App at /app/ (there is currently no native iOS app or iOS widget).
      </p>

      <h2>A reader that respects publishers</h2>
      <p>
        Reader mode prepares freely accessible and opted-in articles cleanly, respects publisher opt-outs, strips tracking parameters from shared links, creates shareable quote cards locally, and always links directly back to the original publisher. Paywalls are never bypassed.
      </p>

      <h2>Private by design</h2>
      <p>
        No tracking, no advertising, no user account. Your sources, bookmarks, reading history and preferences stay on your device. On Android, feeds are fetched directly from publishers; the web app fetches via our OpenNews server (Cloudflare Pages Functions) without storing access logs. Details are on the <a href="/privatsphaere/">privacy page</a> (German) and in the <a href="/datenschutz/">privacy policy</a> (including an English summary).
      </p>

      <p>
        <a href="/en/">Back to the overview</a> · <a href={webAppHref()}>Open the web app</a> · <a href="/changelog/">Changelog</a>
      </p>
    </article>
  );
}

export function EnglishPage({ path }: { path: Route }) {
  if (path === '/en/') {
    return <LandingPage locale="en" />;
  }

  return (
    <>
      <a href="#inhalt" className="skip">Skip to content</a>
      <header className="header">
        <div className="wrap header-inner">
          <Brand />
          <nav aria-label="Main navigation">
            <a href="/en/features/">Features</a>
            <a href="/privatsphaere/">Privacy (DE)</a>
            <a href="/faq/">FAQ (DE)</a>
            <a href="/changelog/">Changelog</a>
            <a href="/">Deutsch</a>
          </nav>
          <a className="button nav-action" href={webAppHref()}>
            Web app <Arrow />
          </a>
        </div>
      </header>
      <main id="inhalt" tabIndex={-1}>
        <EnglishFeatures />
      </main>
      <footer className="wrap footer">
        <div>
          <Brand />
          <p>News from your sources.</p>
        </div>
        <nav aria-label="Further links">
          <a href="/en/">Overview</a>
          <a href="/en/features/">Features</a>
          <a href="/privatsphaere/">Privacy (DE)</a>
          <a href="/datenschutz/">Privacy policy</a>
          <a href="/kontakt/">Contact (DE)</a>
          <a href={site.sourceUrl} target="_blank" rel="noopener noreferrer">Source code</a>
          <a href={`${site.sourceUrl}/blob/main/LICENSE`} target="_blank" rel="noopener noreferrer">License</a>
        </nav>
        <label hidden>
          Theme{' '}
          <select id="theme">
            <option value="system">System</option>
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </label>
      </footer>
    </>
  );
}

import type { Route } from './content/meta.ts';
import { faqEntriesEn } from './content/faq.ts';
import { site } from './content/site.ts';

function Arrow() {
  return <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6" /></svg>;
}

function Brand() {
  return <a className="brand" href="/en/"><img src="/icon-192.png" alt="" width="32" height="32" />OpenNews</a>;
}

const webAppHref = () => site.webAppUrl ?? 'https://opennews-app.pages.dev/app/';

function EnglishFeatures() {
  return <article className="wrap prose">
    <h1>OpenNews features</h1>
    <p className="legal-meta">Free · Open source (AGPL-3.0) · No account · No tracking · No ads</p>
    <h2>Your sources, bundled perspectives</h2>
    <p>OpenNews starts with 164 curated feeds in 6 languages. Related reporting appears side by side, so you can compare perspectives instead of being fed a single algorithmic view. Add your own RSS and Atom feeds, import and export via OPML, and mute sources that do not fit.</p>
    <h2>Radio, clips and a daily briefing</h2>
    <p>More than 72 live radio stations, short video clips and an audio daily briefing are built in – including sync to Android Auto for listening in the car.</p>
    <h2>Always at hand</h2>
    <p>An Android home-screen widget shows your most important stories without opening the app. The offline pack downloads up to 25 articles to take along and read without a connection.</p>
    <h2>A reader that respects publishers</h2>
    <p>The optional reader mode prepares freely accessible articles cleanly and always links back to the original publisher. Paywalls are never bypassed.</p>
    <h2>Private by design</h2>
    <p>No tracking, no advertising, no account. Your sources, reading history and settings stay on your device. Details are on the <a href="/privatsphaere/">privacy page</a> (German) and in the <a href="/datenschutz/">privacy policy</a>.</p>
    <p><a href="/en/">Back to the overview</a> · <a href={webAppHref()}>Open the web app</a></p>
  </article>;
}

function EnglishHome() {
  return <article className="wrap prose">
    <h1>Your news. Your sources. Your overview.</h1>
    <p>OpenNews is a free, open-source news app for the web and Android. It bundles news from 164 feeds in 6 languages, shows related reporting side by side so you can compare perspectives, and adds live radio and video clips – completely without tracking, an account or advertising.</p>
    <h2>What OpenNews does</h2>
    <ul>
      <li>164 curated feeds in 6 languages, plus your own RSS/Atom subscriptions (OPML import &amp; export)</li>
      <li>Bundled perspectives: related articles from several sources at a glance</li>
      <li>72+ live radio stations, video clips and a daily audio briefing</li>
      <li>Android home-screen widget, offline reading pack and Android Auto</li>
      <li>A reader mode that respects publishers and never bypasses paywalls</li>
    </ul>
    <p>See everything in detail on the <a href="/en/features/">features page</a>.</p>
    <h2>Private by design</h2>
    <p>No tracking, no ads, no sign-up. Sources, bookmarks and settings remain on your device. Read the <a href="/privatsphaere/">privacy page</a> (German) for how this works in practice.</p>
    <h2>Frequently asked questions</h2>
    {faqEntriesEn.map((item) => <section className="notice-section" key={item.question}>
      <h3>{item.question}</h3>
      <p>{item.answer}</p>
    </section>)}
    <h2>Try it now</h2>
    <p>OpenNews runs instantly in the browser as a progressive web app on iOS, iPadOS, macOS, Windows and Linux – or install the Android app via Google Play (closed test for now). <a href={webAppHref()}>Open the web app</a> · <a href="https://github.com/mixxermannipro/OpenNews" target="_blank" rel="noopener noreferrer">Source code on GitHub</a></p>
    <p><a href="/">Deutsche Version</a></p>
  </article>;
}

export function EnglishPage({ path }: { path: Route }) {
  const isFeatures = path === '/en/features/';
  return <>
    <a href="#inhalt" className="skip">Skip to content</a>
    <header className="header"><div className="wrap header-inner">
      <Brand />
      <nav aria-label="Main navigation">
        <a href="/en/features/">Features</a><a href="/privatsphaere/">Privacy</a><a href="/faq/">FAQ (German)</a><a href="/">Deutsch</a>
      </nav>
      <a className="button nav-action" href={webAppHref()}>Web app <Arrow /></a>
    </div></header>
    <main id="inhalt" tabIndex={-1}>{isFeatures ? <EnglishFeatures /> : <EnglishHome />}</main>
    <footer className="wrap footer">
      <div><Brand /><p>News from your sources.</p></div>
      <nav aria-label="Further links">
        <a href="/en/features/">Features</a><a href="/privatsphaere/">Privacy</a><a href="/kontakt/">Contact (German)</a><a href={site.sourceUrl} target="_blank" rel="noopener noreferrer">Source code</a>
      </nav>
    </footer>
  </>;
}

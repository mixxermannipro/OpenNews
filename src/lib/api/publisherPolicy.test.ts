import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FREE_FULL_TEXT_SOURCE_IDS,
  hasPaywallMarkup,
  hasRobotsNoArchiveOrNoAi,
  isFreeOpenSource,
  isLikelyPaywalledArticle,
  isPublisherOptedOut,
} from './publisherPolicy.ts';

describe('publisherPolicy', () => {
  it('matches publisher opt-out domains and subdomains', () => {
    assert.equal(isPublisherOptedOut('https://news.example.de/artikel/1', 'example.de'), true);
    assert.equal(isPublisherOptedOut('https://www.example.de/artikel/1', 'example.de'), true);
    assert.equal(isPublisherOptedOut('https://other-example.de/artikel/1', 'example.de'), false);
    assert.equal(isPublisherOptedOut('not-a-url', 'example.de'), false);
  });

  it('detects noarchive and noai in headers and HTML meta tags', () => {
    assert.equal(
      hasRobotsNoArchiveOrNoAi(new Headers({ 'X-Robots-Tag': 'noindex, noarchive' }), '<html></html>'),
      true,
    );
    assert.equal(
      hasRobotsNoArchiveOrNoAi(null, '<html><head><meta name="robots" content="index, noai"></head></html>'),
      true,
    );
    assert.equal(
      hasRobotsNoArchiveOrNoAi(null, '<html><head><meta content="noimageai" name="googlebot"></head></html>'),
      true,
    );
    assert.equal(
      hasRobotsNoArchiveOrNoAi(new Headers({ 'X-Robots-Tag': 'index, follow' }), '<html><head><meta name="robots" content="index, follow"></head></html>'),
      false,
    );
  });

  it('detects JSON-LD, microdata, and meta paywall markers', () => {
    assert.equal(
      hasPaywallMarkup('<script type="application/ld+json">{"@type":"NewsArticle","isAccessibleForFree":false}</script>'),
      true,
    );
    assert.equal(
      hasPaywallMarkup('<meta itemprop="isAccessibleForFree" content="False">'),
      true,
    );
    assert.equal(
      hasPaywallMarkup('<meta property="article:content_tier" content="locked">'),
      true,
    );
    assert.equal(
      hasPaywallMarkup('<div data-paywall-state="locked">Bitte abonnieren</div>'),
      true,
    );
    assert.equal(
      hasPaywallMarkup('<script type="application/ld+json">{"@type":"NewsArticle","isAccessibleForFree":true}</script><p>Freier Artikel</p>'),
      false,
    );
  });

  it('enables free public-service sources by default and detects likely paywalled articles', () => {
    assert.equal(DEFAULT_FREE_FULL_TEXT_SOURCE_IDS.includes('tagesschau'), true);
    assert.equal(DEFAULT_FREE_FULL_TEXT_SOURCE_IDS.includes('deutschlandfunk'), true);
    assert.equal(DEFAULT_FREE_FULL_TEXT_SOURCE_IDS.includes('zdfheute'), true);
    assert.equal(isFreeOpenSource('tagesschau'), true);
    assert.equal(isFreeOpenSource('spiegel'), false);

    assert.equal(isLikelyPaywalledArticle({
      sourceId: 'spiegel',
      title: '(S+) Geheime Akten zur Energiekrise',
      link: 'https://www.spiegel.de/politik/story-123.html',
    }), true);
    assert.equal(isLikelyPaywalledArticle({
      sourceId: 'sz',
      title: 'Kommentar zur Haushaltslage',
      summary: 'Nur mit SZ+ Abo lesbar.',
      link: 'https://www.sueddeutsche.de/politik/story-1',
    }), true);
    assert.equal(isLikelyPaywalledArticle({
      sourceId: 'heise',
      title: 'heise+ | So sichern Admins Linux-Server richtig ab',
      link: 'https://www.heise.de/ratgeber/linux-123.html',
    }), true);
    assert.equal(isLikelyPaywalledArticle({
      sourceId: 'welt',
      title: 'Exklusiver Bericht aus Berlin',
      link: 'https://www.welt.de/politik/plus123456/bericht.html',
    }), true);
    assert.equal(isLikelyPaywalledArticle({
      sourceId: 'tagesschau',
      title: 'Bundestag beschließt neues Haushaltsgesetz',
      summary: 'Die Koalition hat sich nach langen Verhandlungen geeinigt.',
      link: 'https://www.tagesschau.de/inland/haushalt-100.html',
    }), false);
  });
});

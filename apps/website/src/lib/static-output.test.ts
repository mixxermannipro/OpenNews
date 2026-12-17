import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { productData } from '../content/productData.ts';

const ALL_PAGES = [
  'index.html',
  '404.html',
  'datenschutz/index.html',
  'impressum/index.html',
  'kontakt/index.html',
  'features/index.html',
  'privatsphaere/index.html',
  'faq/index.html',
  'changelog/index.html',
  'en/index.html',
  'en/features/index.html',
];

test('prerendered pages, dynamic version, social assets and strict CSP markup exist', () => {
  const home = readFileSync('dist/index.html', 'utf8');
  const enHome = readFileSync('dist/en/index.html', 'utf8');

  assert.match(home, /<h1[^>]*>[\s\S]*?Deine Nachrichten\./);
  assert.match(enHome, /<html lang="en"/);
  assert.match(enHome, /<h1[^>]*>[\s\S]*?Your news\./);
  assert.match(home, /property="og:title"/);
  assert.doesNotMatch(home, /name="keywords"/);
  assert.doesNotMatch(home, /<!--site-(head|body)-->/);

  for (const file of ALL_PAGES) {
    const html = readFileSync(`dist/${file}`, 'utf8');
    assert.match(html, /<main id="inhalt"/, `${file}: missing <main id="inhalt">`);
    assert.match(html, /<h1[\s>]/, `${file}: missing <h1>`);
    assert.doesNotMatch(html, /\sstyle="/, `${file}: inline style attribute violates strict CSP`);
  }

  for (const asset of [
    'dist/og/opennews.jpg',
    'dist/art/editorial-hero-bg.webp',
    'dist/art/editorial-radio-waves.webp',
    'dist/art/editorial-privacy-vault.webp',
    'dist/screenshots/desktop-heute.webp',
    'dist/screenshots/desktop-heute-light.webp',
    'dist/screenshots/heute.webp',
  ]) {
    assert.ok(readFileSync(asset).length > 0, `missing asset ${asset}`);
  }

  assert.match(readFileSync('dist/_redirects', 'utf8'), /^\/privacy \/datenschutz\/ 301/m);
  assert.match(readFileSync('dist/datenschutz/index.html', 'utf8'), /English – Privacy Policy/);
  assert.match(readFileSync('dist/datenschutz/index.html', 'utf8'), /io\.opennews\.app/);

  const versionPattern = new RegExp(`Version ${productData.version.replaceAll('.', '\\.')}`);
  assert.match(home, new RegExp(`v${productData.version.replaceAll('.', '\\.')}`));
  assert.match(readFileSync('dist/changelog/index.html', 'utf8'), versionPattern);

  const atomFeed = readFileSync('dist/changelog.xml', 'utf8');
  assert.match(atomFeed, /<feed xmlns="http:\/\/www\.w3\.org\/2005\/Atom">/);
  assert.match(atomFeed, versionPattern);
  assert.doesNotMatch(atomFeed, /aggregateRating/);

  const indexNowKey = readFileSync('dist/060b1e7c93ef2fca3204fdaeacbf2ef5.txt', 'utf8').trim();
  assert.equal(indexNowKey, '060b1e7c93ef2fca3204fdaeacbf2ef5');

  assert.match(readFileSync('dist/faq/index.html', 'utf8'), /Häufige Fragen/);

  const robots = readFileSync('dist/robots.txt', 'utf8');
  const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
  if (home.includes('content="noindex, nofollow"')) {
    assert.match(readFileSync('dist/_headers', 'utf8'), /X-Robots-Tag: noindex/);
    assert.doesNotMatch(robots, /Sitemap:/);
    assert.doesNotMatch(sitemap, /<loc>/);
  } else {
    assert.match(robots, /Sitemap: https:\/\//);
    assert.match(sitemap, /<loc>https:\/\//);
    assert.match(home, /application\/ld\+json/);
  }
});

test('live-mode structured data matches visible FAQ questions and omits aggregateRating', () => {
  const req = createRequire(import.meta.url);
  const tsxLoaderUrl = pathToFileURL(req.resolve('tsx')).href;
  const template = readFileSync('index.html', 'utf8');

  const script = `
    import { renderDocument } from ${JSON.stringify(pathToFileURL(join(process.cwd(), 'src/document.tsx')).href)};
    const tpl = process.env.TEST_TEMPLATE;
    console.log(JSON.stringify({
      deHome: renderDocument(tpl, '/'),
      enHome: renderDocument(tpl, '/en/'),
      faqPage: renderDocument(tpl, '/faq/'),
    }));
  `;

  const rawOut = execFileSync(
    process.execPath,
    ['--import', tsxLoaderUrl, '--input-type=module', '-e', script],
    {
      cwd: process.cwd(),
      encoding: 'utf8',
      env: {
        ...process.env,
        TEST_TEMPLATE: template,
        VITE_SITE_STATUS: 'live',
        VITE_RELEASE_APPROVED: 'yes',
        VITE_SITE_URL: 'https://opennews-app.pages.dev',
        VITE_WEB_APP_URL: 'https://opennews-app.pages.dev/app/',
        VITE_OPERATOR_NAME: 'Test Operator',
        VITE_OPERATOR_STREET: 'Teststraße 1',
        VITE_OPERATOR_POSTAL_CODE: '12345',
        VITE_OPERATOR_CITY: 'Teststadt',
        VITE_OPERATOR_COUNTRY: 'Deutschland',
        VITE_CONTACT_EMAIL: 'test@example.com',
        VITE_WEBSITE_PRIVACY_NOTICE: 'Test privacy notice',
      },
    },
  );

  const rendered = JSON.parse(rawOut) as { deHome: string; enHome: string; faqPage: string };

  const extractJsonLd = (html: string) => {
    const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(match, 'expected JSON-LD script in live mode');
    return JSON.parse(match[1]) as { '@graph': Array<Record<string, unknown>> };
  };

  for (const [name, html] of [
    ['/', rendered.deHome],
    ['/en/', rendered.enHome],
  ] as const) {
    assert.doesNotMatch(html, /noindex, nofollow/, `${name} must be indexable in live mode`);
    assert.match(html, /rel="canonical"/);
    assert.match(html, /hreflang="de"/);
    assert.match(html, /hreflang="en"/);
    assert.match(html, /hreflang="x-default"/);

    const ld = extractJsonLd(html);
    assert.doesNotMatch(JSON.stringify(ld), /aggregateRating/);

    const app = ld['@graph'].find((n) => n['@type'] === 'MobileApplication');
    assert.ok(app, `${name}: missing MobileApplication node`);
    assert.equal(app.softwareVersion, productData.version);

    const faqNode = ld['@graph'].find((n) => n['@type'] === 'FAQPage') as
      | { mainEntity: Array<{ name: string }> }
      | undefined;
    assert.ok(faqNode && faqNode.mainEntity.length > 0, `${name}: missing FAQPage`);
    for (const q of faqNode.mainEntity) {
      assert.ok(html.includes(q.name), `${name}: JSON-LD question missing from visible HTML: ${q.name}`);
    }
  }

  const faqLd = extractJsonLd(rendered.faqPage);
  const faqPageNode = faqLd['@graph'].find((n) => n['@type'] === 'FAQPage') as {
    mainEntity: Array<{ name: string }>;
  };
  for (const q of faqPageNode.mainEntity) {
    assert.ok(rendered.faqPage.includes(q.name), `/faq/: JSON-LD question missing from visible HTML: ${q.name}`);
  }
});

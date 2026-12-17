import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { loadProductData } from './productData.ts';

test('productData reads live OpenNews version, catalog, radio, offline pack and changelog accurately', () => {
  const data = loadProductData();
  const versionProps = readFileSync('../../version.properties', 'utf8');
  const expectedVersion = versionProps.match(/^versionName=(.+)$/m)?.[1]?.trim();
  const expectedCode = Number.parseInt(versionProps.match(/^versionCode=(\d+)$/m)?.[1] ?? '0', 10);

  assert.equal(data.version, expectedVersion);
  assert.equal(data.versionCode, expectedCode);
  assert.equal(data.license, 'AGPL-3.0-or-later');
  assert.ok(data.sourcesCount >= 100, `expected >= 100 catalog sources, got ${data.sourcesCount}`);
  assert.equal(data.languageCount, 6);
  assert.deepEqual(
    data.languages.map((l) => l.code),
    ['de', 'en', 'fr', 'es', 'it', 'pt'],
  );
  assert.ok(data.languages.some((l) => l.autonym === 'Português'));
  assert.ok(!data.languages.some((l) => l.autonym === 'Nederlands'));
  assert.ok(data.starterPacksCount >= 10);
  assert.ok(data.radioCount >= 50);
  assert.equal(data.offlinePackMax, 25);
  assert.equal(data.changelogEntries[0]?.version, expectedVersion);
});

test('rebuilding with modified version.properties, CHANGELOG.md and catalogs updates rendered HTML, JSON-LD and Atom feed automatically', () => {
  const tmpRoot = mkdtempSync(join(tmpdir(), 'opennews-website-sync-'));
  try {
    mkdirSync(join(tmpRoot, 'src/lib/feeds'), { recursive: true });
    mkdirSync(join(tmpRoot, 'src/lib/audio'), { recursive: true });
    mkdirSync(join(tmpRoot, 'src/lib/reader'), { recursive: true });

    writeFileSync(
      join(tmpRoot, 'version.properties'),
      'versionCode=999\nversionName=9.8.7\n',
    );
    writeFileSync(
      join(tmpRoot, 'package.json'),
      JSON.stringify({ name: 'opennews', version: '9.8.7', license: 'AGPL-3.0-or-later' }),
    );
    writeFileSync(
      join(tmpRoot, 'CHANGELOG.md'),
      [
        '# Changelog',
        '',
        '## [Unreleased]',
        '',
        '## [9.8.7] - 2027-01-15',
        '',
        '### Hinzugefügt',
        '- **Automatik-Test:** Alle Website-Metadaten ziehen den neuen Stand 9.8.7 direkt aus den Quelldateien.',
        '',
      ].join('\n'),
    );
    writeFileSync(
      join(tmpRoot, 'src/lib/feeds/catalog.ts'),
      `export const DEFAULT_SOURCES = [
        { id: 's1', name: 'Test DE', language: 'de' },
        { id: 's2', name: 'Test EN', language: 'en' },
      ];
      export const STARTER_PACKS = [
        { id: 'p1', language: 'all', label: 'Test-Paket', subtitle: 'Test DE, Test EN' },
      ];`,
    );
    writeFileSync(
      join(tmpRoot, 'src/lib/audio/radioCatalog.ts'),
      `export const RADIO_STATIONS = [
        { id: 'r1', name: 'Radio Eins Test' },
        { id: 'r2', name: 'Radio Zwei Test' },
        { id: 'r3', name: 'Radio Drei Test' },
      ];`,
    );
    writeFileSync(
      join(tmpRoot, 'src/lib/reader/offlinePack.ts'),
      'export async function downloadArticlesForOffline(a: unknown[], options: { maxCount?: number } = {}) { const maxCount = Math.max(1, options.maxCount ?? 12); return maxCount; }\n',
    );

    const req = createRequire(import.meta.url);
    const tsxLoaderUrl = pathToFileURL(req.resolve('tsx')).href;
    const template = readFileSync('index.html', 'utf8');

    const script = `
      import { renderDocument } from ${JSON.stringify(pathToFileURL(join(process.cwd(), 'src/document.tsx')).href)};
      import { buildAtomFeedXml, changelogEntries } from ${JSON.stringify(pathToFileURL(join(process.cwd(), 'src/content/changelog.ts')).href)};
      import { productData } from ${JSON.stringify(pathToFileURL(join(process.cwd(), 'src/content/productData.ts')).href)};
      const tpl = process.env.TEST_TEMPLATE;
      console.log(JSON.stringify({
        productData,
        homeHtml: renderDocument(tpl, '/'),
        enHtml: renderDocument(tpl, '/en/'),
        changelogHtml: renderDocument(tpl, '/changelog/'),
        atomXml: buildAtomFeedXml('https://opennews-app.pages.dev', changelogEntries),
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
          OPENNEWS_REPO_ROOT: tmpRoot,
          TEST_TEMPLATE: template,
          VITE_SITE_STATUS: 'live',
          VITE_RELEASE_APPROVED: 'yes',
          VITE_SITE_URL: 'https://opennews-app.pages.dev',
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

    const result = JSON.parse(rawOut) as {
      productData: { version: string; versionCode: number; sourcesCount: number; languageCount: number; radioCount: number; offlinePackMax: number };
      homeHtml: string;
      enHtml: string;
      changelogHtml: string;
      atomXml: string;
    };

    assert.equal(result.productData.version, '9.8.7');
    assert.equal(result.productData.versionCode, 999);
    assert.equal(result.productData.sourcesCount, 2);
    assert.equal(result.productData.languageCount, 2);
    assert.equal(result.productData.radioCount, 3);
    assert.equal(result.productData.offlinePackMax, 12);

    assert.match(result.homeHtml, /Version 9\.8\.7 \(Build 999\)/);
    assert.match(result.homeHtml, /2027-01-15/);
    assert.match(result.homeHtml, /"softwareVersion":"9\.8\.7"/);
    assert.match(result.homeHtml, /"dateModified":"2027-01-15"/);
    assert.match(result.homeHtml, /bis zu 12 Artikel/);

    assert.match(result.enHtml, /Version 9\.8\.7 \(Build 999\)/);
    assert.match(result.enHtml, /2 curated feeds in 2 languages/);

    assert.match(result.changelogHtml, /Version 9\.8\.7/);
    assert.match(result.changelogHtml, /Automatik-Test/);

    assert.match(result.atomXml, /Version 9\.8\.7 – Automatik-Test/);
    assert.match(result.atomXml, /2027-01-15T00:00:00Z/);
  } finally {
    rmSync(tmpRoot, { recursive: true, force: true });
  }
});

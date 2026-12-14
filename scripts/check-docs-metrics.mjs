import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { readAppVersion } from './lib/appVersion.mjs';

const root = process.cwd();
const readmePath = path.join(root, 'README.md');
const productPath = path.join(root, 'PRODUCT.md');
const changelogPath = path.join(root, 'CHANGELOG.md');
const appVersion = readAppVersion(root);
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const websitePkg = JSON.parse(fs.readFileSync(path.join(root, 'apps/website/package.json'), 'utf8'));

if (pkg.version !== appVersion.version) {
  console.error(`package.json version (${pkg.version}) does not match version.properties (${appVersion.version}).`);
  process.exit(1);
}
if (websitePkg.version !== appVersion.version) {
  console.error(
    `apps/website/package.json version (${websitePkg.version}) does not match version.properties (${appVersion.version}).`,
  );
  process.exit(1);
}

const readmeLines = fs.readFileSync(readmePath, 'utf8').split(/\r?\n/);
if (readmeLines.length >= 250) {
  console.error(`README.md must stay under 250 lines (currently ${readmeLines.length}).`);
  process.exit(1);
}

// Verify every local markdown link in README.md resolves cleanly on disk.
const readmeText = readmeLines.join('\n');
if (!readmeText.includes(`version-${appVersion.version}-`) || !readmeText.includes(`(${'`'}${appVersion.version}${'`'})`)) {
  console.error(`README.md is missing current version ${appVersion.version} from version.properties.`);
  process.exit(1);
}
const productText = fs.readFileSync(productPath, 'utf8');
if (!productText.includes(`v${appVersion.version}`)) {
  console.error(`PRODUCT.md is missing current version v${appVersion.version} from version.properties.`);
  process.exit(1);
}
const linkRe = /\]\(([^)#\s]+(?:#[^)\s]*)?)\)/g;
const missingLinks = [];
for (const match of readmeText.matchAll(linkRe)) {
  const rawTarget = match[1];
  if (/^(https?:|mailto:)/i.test(rawTarget)) continue;
  const relPath = rawTarget.split('#')[0];
  if (!relPath) continue;
  if (!fs.existsSync(path.join(root, relPath))) {
    missingLinks.push(relPath);
  }
}
if (missingLinks.length > 0) {
  console.error(`README.md references missing local paths: ${missingLinks.join(', ')}`);
  process.exit(1);
}

// Verify CHANGELOG.md documents the current version.properties version.
if (!fs.existsSync(changelogPath)) {
  console.error('CHANGELOG.md is missing.');
  process.exit(1);
}
const changelogText = fs.readFileSync(changelogPath, 'utf8');
if (!changelogText.includes(`## [${appVersion.version}]`)) {
  console.error(`CHANGELOG.md does not contain a heading for [${appVersion.version}].`);
  process.exit(1);
}

// Extract live repository metrics.
const catalogRaw = execFileSync(
  process.execPath,
  [
    '--import',
    'tsx',
    '-e',
    "import { DEFAULT_SOURCES, STARTER_PACKS } from './src/lib/feeds/catalog.ts'; import { RADIO_STATIONS } from './src/lib/audio/radioCatalog.ts'; console.log(JSON.stringify({ sources: DEFAULT_SOURCES.length, packs: STARTER_PACKS.length, radio: RADIO_STATIONS.length }));",
  ],
  { cwd: root, encoding: 'utf8' },
);
const counts = JSON.parse(catalogRaw.trim());

function countFilesRecursive(dir, predicate) {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      total += countFilesRecursive(full, predicate);
    } else if (entry.isFile() && predicate(entry.name)) {
      total += 1;
    }
  }
  return total;
}

function countAndroidTests(dir) {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      total += countAndroidTests(full);
    } else if (entry.isFile() && entry.name.endsWith('.java')) {
      const content = fs.readFileSync(full, 'utf8');
      total += (content.match(/@Test\b/g) || []).length;
    }
  }
  return total;
}

const unitTestFiles =
  countFilesRecursive(path.join(root, 'src/lib'), f => f.endsWith('.test.ts')) +
  countFilesRecursive(path.join(root, 'src/hooks'), f => f.endsWith('.test.ts'));
const e2eFiles = fs.readdirSync(path.join(root, 'e2e')).filter(f => f.endsWith('.spec.ts')).length;
const androidTests = countAndroidTests(path.join(root, 'native/android/test'));

const expectedMetrics = [
  { label: 'catalog sources', pattern: new RegExp(`\\b${counts.sources}\\s+vorkonfigurierte Feeds\\b`), expected: `${counts.sources} vorkonfigurierte Feeds` },
  { label: 'starter packs', pattern: new RegExp(`\\b${counts.packs}\\s+Starterpakete\\b`), expected: `${counts.packs} Starterpakete` },
  { label: 'radio stations', pattern: new RegExp(`\\b${counts.radio}\\s+HTTPS-Radiosender\\b`), expected: `${counts.radio} HTTPS-Radiosender` },
  { label: 'web unit test files', pattern: new RegExp(`Web-Unit-Tests:\\*\\*\\s+\\d+\\s+Tests in ${unitTestFiles} Dateien\\b`), expected: `${unitTestFiles} web unit test files` },
  { label: 'Android JUnit tests', pattern: new RegExp(`Android-JUnit-Tests:\\*\\*\\s+${androidTests}\\s+Tests in`), expected: `${androidTests} Android JUnit tests` },
  { label: 'Playwright E2E specs', pattern: new RegExp(`Playwright E2E:\\*\\*\\s+\\d+\\s+Browsertests in ${e2eFiles} Dateien\\b`), expected: `${e2eFiles} Playwright specs` },
];

const mismatches = expectedMetrics.filter(metric => !metric.pattern.test(readmeText));
if (mismatches.length > 0) {
  console.error(
    `README.md metrics are out of sync with the codebase:\n` +
      mismatches.map(m => `  - ${m.label}: expected ${m.expected}`).join('\n'),
  );
  process.exit(1);
}

console.log(
  `Docs metrics OK: README ${readmeLines.length} lines (<250), version ${pkg.version}, ` +
    `${counts.sources} catalog sources, ${counts.packs} starter packs, ${counts.radio} radio stations, ` +
    `${unitTestFiles} web unit test files, ${androidTests} Android JUnit tests, ${e2eFiles} Playwright specs.`,
);
